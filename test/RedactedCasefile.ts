import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { RedactedCasefile, RedactedCasefile__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type InvestigatorAddresses = [string, string, string, string];

describe("REDACTED - The Casefile", function () {
  let signers: HardhatEthersSigner[];
  let game: RedactedCasefile;
  let gameAddress: string;
  let investigators: InvestigatorAddresses;
  let caseId: number;

  before(async function () {
    signers = await ethers.getSigners();
  });

  beforeEach(async function () {
    if (!fhevm.isMock) {
      console.warn("These tests require the local FHEVM mock environment");
      this.skip();
    }

    const factory = (await ethers.getContractFactory("RedactedCasefile")) as RedactedCasefile__factory;

    game = (await factory.deploy()) as RedactedCasefile;
    await game.waitForDeployment();

    gameAddress = await game.getAddress();

    investigators = [signers[1].address, signers[2].address, signers[3].address, signers[4].address];

    await game.createCase(investigators);
    caseId = 1;
  });

  it("creates a case with four investigators", async function () {
    const players = await game.getInvestigators(caseId);

    expect(players).to.deep.equal(investigators);

    const status = await game.getCaseStatus(caseId);
    expect(status.started).to.equal(true);
    expect(status.accusationSubmitted).to.equal(false);
  });

  it("allows each investigator to decrypt their own two clues", async function () {
    for (let player = 0; player < 4; player++) {
      const signer = signers[player + 1];

      for (let clueIndex = player * 2; clueIndex < player * 2 + 2; clueIndex++) {
        const encryptedClue = await game.connect(signer).getMyClue(caseId, clueIndex);

        const clearClue = await fhevm.userDecryptEbool(encryptedClue, gameAddress, signer);

        expect(typeof clearClue).to.equal("boolean");
      }
    }
  });

  it("allows all four investigators to decrypt the shared probability hint", async function () {
    for (let player = 0; player < 4; player++) {
      const signer = signers[player + 1];

      const encryptedHint = await game.connect(signer).getMyHint(caseId);

      const clearHint = await fhevm.userDecryptEuint(FhevmType.euint8, encryptedHint, gameAddress, signer);

      expect([0, 1]).to.include(Number(clearHint));
    }
  });

  it("prevents an investigator from retrieving another player's clue", async function () {
    await expect(game.connect(signers[1]).getMyClue(caseId, 2)).to.be.revertedWithCustomError(game, "NotYourClue");
  });

  it("rejects duplicate investigator addresses", async function () {
    const duplicatePlayers: InvestigatorAddresses = [signers[1].address, signers[2].address, signers[2].address, signers[4].address];

    await expect(game.createCase(duplicatePlayers)).to.be.revertedWithCustomError(game, "DuplicateInvestigator");
  });

  it("prevents outsiders from retrieving the shared probability hint", async function () {
    await expect(game.connect(signers[5]).getMyHint(caseId)).to.be.revertedWithCustomError(game, "NotInvestigator");
  });

  it("generates eight clues with exactly one corrupted bit", async function () {
    const bits: number[] = [];

    for (let clueIndex = 0; clueIndex < 8; clueIndex++) {
      const player = signers[Math.floor(clueIndex / 2) + 1];

      const encryptedClue = await game.connect(player).getMyClue(caseId, clueIndex);

      const clearClue = await fhevm.userDecryptEbool(encryptedClue, gameAddress, player);

      bits.push(Number(clearClue));
    }

    const signatures = [
      [0, 0, 0, 0, 1, 1, 1, 1],
      [0, 0, 1, 1, 0, 0, 1, 1],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [1, 1, 1, 1, 0, 0, 0, 0],
    ];

    const distances = signatures.map((signature) =>
      bits.reduce((distance, bit, index) => distance + Number(bit !== signature[index]), 0),
    );

    expect(distances.filter((distance) => distance === 1)).to.have.length(1);
    expect(distances.every((distance) => distance === 1 || distance >= 3)).to.equal(true);
  });

  it("verifies the encrypted verdict after team voting", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, i === 3 ? 1 : 0, i === 3 ? 1 : 0);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    for (let i = 0; i < 3; i++) {
      const vote = votes[i];
      await game.connect(vote.signer).revealVote(caseId, vote.suspect, vote.clue, vote.salt);
    }

    const receipt = await ethers.provider.getTransactionReceipt(
      await game
        .connect(signers[1])
        .getAddress()
        .then(async () => {
          return (await game.queryFilter(game.filters.AccusationSubmitted(caseId), -1))[0].transactionHash;
        }),
    );

    expect(receipt).not.to.equal(null);

    const verdictEvent = receipt!.logs
      .map((log) => {
        try {
          return game.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((event) => event?.name === "AccusationSubmitted");

    expect(verdictEvent).not.to.equal(undefined);

    const verdictHandle = verdictEvent!.args.verdictHandle as `0x${string}`;
    const decrypted = await fhevm.publicDecrypt([verdictHandle]);
    const clearResult = decrypted.clearValues[verdictHandle];

    expect(typeof clearResult).to.equal("boolean");

    await game.resolveCase(caseId, decrypted.abiEncodedClearValues, decrypted.decryptionProof);

    const status = await game.getCaseStatus(caseId);
    expect(status.resolved).to.equal(true);
    expect(status.won).to.equal(clearResult);
    await expect(
      game.resolveCase(caseId, decrypted.abiEncodedClearValues, decrypted.decryptionProof),
    ).to.be.revertedWithCustomError(game, "AlreadyResolved");
  });

  async function makeVote(playerIndex: number, suspect: number, clue: number) {
    const signer = signers[playerIndex + 1];
    const salt = ethers.id(`case-${caseId}-player-${playerIndex}`);
    const network = await ethers.provider.getNetwork();

    const commitment = ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(
        ["uint256", "uint8", "uint8", "bytes32", "address", "address", "uint256"],
        [caseId, suspect, clue, salt, signer.address, gameAddress, network.chainId],
      ),
    );

    return { signer, salt, commitment, suspect, clue };
  }

  it("starts the reveal phase after all four investigators commit", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, 0, 0);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    const voting = await game.getVotingStatus(caseId);

    expect(voting.commitCount).to.equal(4);
    expect(voting.revealPhaseStarted).to.equal(true);
    expect(voting.revealDeadline).to.be.greaterThan(0);
  });

  it("accepts three matching reveals and creates the encrypted verdict", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, i === 3 ? 1 : 0, i === 3 ? 1 : 0);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    for (let i = 0; i < 3; i++) {
      const vote = votes[i];
      await game.connect(vote.signer).revealVote(caseId, vote.suspect, vote.clue, vote.salt);
    }

    const status = await game.getCaseStatus(caseId);
    const voting = await game.getVotingStatus(caseId);

    expect(status.accusationSubmitted).to.equal(true);
    expect(voting.votingClosed).to.equal(true);
    expect(voting.noConsensus).to.equal(false);
    expect(voting.revealCount).to.equal(3);
  });

  it("closes a 2-2 split without creating an accusation", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, i < 2 ? 0 : 1, i < 2 ? 0 : 1);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    for (const vote of votes) {
      await game.connect(vote.signer).revealVote(caseId, vote.suspect, vote.clue, vote.salt);
    }

    const status = await game.getCaseStatus(caseId);
    const voting = await game.getVotingStatus(caseId);

    expect(status.accusationSubmitted).to.equal(false);
    expect(voting.votingClosed).to.equal(true);
    expect(voting.noConsensus).to.equal(true);
    expect(voting.revealCount).to.equal(4);
  });

  it("prevents outsiders from submitting vote commitments", async function () {
    await expect(game.connect(signers[5]).commitVote(caseId, ethers.id("outsider"))).to.be.revertedWithCustomError(
      game,
      "NotInvestigator",
    );
  });

  it("prevents an investigator from committing twice", async function () {
    const vote = await makeVote(0, 0, 0);

    await game.connect(vote.signer).commitVote(caseId, vote.commitment);

    await expect(game.connect(vote.signer).commitVote(caseId, vote.commitment)).to.be.revertedWithCustomError(
      game,
      "AlreadyCommitted",
    );
  });

  it("rejects a reveal with the wrong secret salt", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, 0, 0);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    const vote = votes[0];

    await expect(
      game.connect(vote.signer).revealVote(caseId, vote.suspect, vote.clue, ethers.id("wrong-salt")),
    ).to.be.revertedWithCustomError(game, "CommitmentMismatch");
  });

  it("rejects an invalid suspect number", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, 4, 0);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    const vote = votes[0];

    await expect(game.connect(vote.signer).revealVote(caseId, 4, 0, vote.salt)).to.be.revertedWithCustomError(
      game,
      "InvalidSuspect",
    );
  });

  it("rejects an invalid corrupted clue index", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, 0, 8);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    const vote = votes[0];

    await expect(game.connect(vote.signer).revealVote(caseId, 0, 8, vote.salt)).to.be.revertedWithCustomError(
      game,
      "InvalidClue",
    );
  });

  it("prevents an investigator from revealing without committing", async function () {
    const vote = await makeVote(0, 0, 0);

    await expect(
      game.connect(vote.signer).revealVote(caseId, vote.suspect, vote.clue, vote.salt),
    ).to.be.revertedWithCustomError(game, "RevealPhaseNotStarted");
  });

  it("prevents an investigator from revealing twice", async function () {
    const votes = [];

    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, 0, 0);
      votes.push(vote);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    const vote = votes[0];

    await game.connect(vote.signer).revealVote(caseId, vote.suspect, vote.clue, vote.salt);

    await expect(
      game.connect(vote.signer).revealVote(caseId, vote.suspect, vote.clue, vote.salt),
    ).to.be.revertedWithCustomError(game, "AlreadyRevealed");
  });

  it("closes the case when the commitment deadline expires", async function () {
    await ethers.provider.send("evm_increaseTime", [30 * 60 + 1]);
    await ethers.provider.send("evm_mine", []);

    await game.expireCommitPhase(caseId);

    const voting = await game.getVotingStatus(caseId);
    const status = await game.getCaseStatus(caseId);

    expect(voting.votingClosed).to.equal(true);
    expect(voting.noConsensus).to.equal(true);
    expect(status.accusationSubmitted).to.equal(false);
  });

  it("closes the case when the reveal deadline expires", async function () {
    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, 0, 0);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    await ethers.provider.send("evm_increaseTime", [30 * 60 + 1]);
    await ethers.provider.send("evm_mine", []);

    await game.expireRevealPhase(caseId);

    const voting = await game.getVotingStatus(caseId);
    const status = await game.getCaseStatus(caseId);

    expect(voting.votingClosed).to.equal(true);
    expect(voting.noConsensus).to.equal(true);
    expect(status.accusationSubmitted).to.equal(false);
  });

  it("rejects a zero address as an investigator", async function () {
    const invalidPlayers: InvestigatorAddresses = [signers[1].address, ethers.ZeroAddress, signers[3].address, signers[4].address];

    await expect(game.createCase(invalidPlayers)).to.be.revertedWithCustomError(game, "InvalidInvestigator");
  });

  it("prevents outsiders from revealing votes", async function () {
    for (let i = 0; i < 4; i++) {
      const vote = await makeVote(i, 0, 0);
      await game.connect(vote.signer).commitVote(caseId, vote.commitment);
    }

    await expect(
      game.connect(signers[5]).revealVote(caseId, 0, 0, ethers.id("outsider-salt")),
    ).to.be.revertedWithCustomError(game, "NotInvestigator");
  });
});
