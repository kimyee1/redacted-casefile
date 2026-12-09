// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint8, euint16} from "@fhevm/solidity/lib/FHE.sol";

import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @author REDACTED Team
/// @title REDACTED - The Casefile
/// @notice Cooperative confidential detective game.
contract RedactedCasefile is ZamaEthereumConfig {
    /// @notice Number of investigators required for each case.
    uint8 public constant PLAYER_COUNT = 4;
    /// @notice Number of encrypted clues generated for each case.
    uint8 public constant CLUE_COUNT = 8;

    // Custom errors
    error InvalidInvestigator();
    error DuplicateInvestigator();
    error CaseNotFound();
    error InvalidClue();
    error NotYourClue();
    error NotInvestigator();
    error VotingIsClosed();
    error AccusationAlreadySubmitted();
    error CommitPhaseEnded();
    error EmptyCommitment();
    error AlreadyCommitted();
    error RevealPhaseNotStarted();
    error RevealPhaseEnded();
    error InvalidSuspect();
    error NoCommitmentFound();
    error AlreadyRevealed();
    error CommitmentMismatch();
    error AllPlayersCommitted();
    error CommitPhaseActive();
    error AllPlayersRevealed();
    error RevealPhaseActive();
    error NoAccusation();
    error AlreadyResolved();

    // Hint codes:
    // 0 = A suspect has a clear probability lead.
    // 1 = The leading suspects have closely matched odds.

    /// @notice Stores encrypted case secrets and investigator voting state.
    struct CaseData {
        address[4] investigators;
        euint8 culprit;
        euint8 corruptedClue;
        euint8 probabilityHint;
        ebool[8] clues;
        ebool verdict;
        // Team voting state
        bytes32[4] voteCommitments;
        uint8[4] votedSuspects;
        uint8[4] votedClues;
        bool[4] hasCommitted;
        bool[4] hasRevealed;
        uint8 commitCount;
        uint8 revealCount;
        uint64 commitDeadline;
        uint64 revealDeadline;
        bool revealPhaseStarted;
        bool votingClosed;
        bool noConsensus;
        bool started;
        bool accusationSubmitted;
        bool resolved;
        bool won;
    }

    /// @notice ID assigned to the next case created.
    uint256 public nextCaseId = 1;
    /// @dev Internal storage for all cases, indexed by case ID.
    mapping(uint256 caseId => CaseData caseData) private cases;

    /// @notice Emitted when a new case is created.
    /// @param caseId ID of the new case.
    event CaseCreated(uint256 indexed caseId);

    /// @notice Emitted when a clue is assigned to an investigator.
    /// @param caseId ID of the case.
    /// @param clueIndex Index of the assigned clue.
    /// @param investigator Address receiving the clue.
    event ClueAssigned(uint256 indexed caseId, uint8 indexed clueIndex, address indexed investigator);

    /// @notice Emitted when the team accusation produces an encrypted verdict.
    /// @param caseId ID of the case.
    /// @param verdictHandle Handle of the encrypted verdict.
    event AccusationSubmitted(uint256 indexed caseId, bytes32 verdictHandle);

    /// @notice Emitted when the encrypted verdict is publicly verified.
    /// @param caseId ID of the case.
    /// @param won Whether the investigators solved the case correctly.
    event CaseResolved(uint256 indexed caseId, bool indexed won);

    /// @notice Emitted when an investigator submits a vote commitment.
    /// @param caseId ID of the case.
    /// @param investigator Address submitting the commitment.
    event VoteCommitted(uint256 indexed caseId, address indexed investigator);
    /// @notice Emitted when all investigators have committed and revealing begins.
    /// @param caseId ID of the case.
    /// @param deadline Timestamp after which the reveal phase expires.
    event RevealPhaseStarted(uint256 indexed caseId, uint64 indexed deadline);
    /// @notice Emitted when an investigator reveals their committed vote.
    /// @param caseId ID of the case.
    /// @param investigator Address revealing the vote.
    /// @param suspect Suspect selected by the investigator.
    /// @param corruptedClue Clue index selected by the investigator.
    event VoteRevealed(
        uint256 indexed caseId,
        address indexed investigator,
        uint8 indexed suspect,
        uint8 corruptedClue
    );
    /// @notice Emitted when voting closes.
    /// @param caseId ID of the case.
    /// @param noConsensus True if no accusation reached consensus.
    event VotingClosed(uint256 indexed caseId, bool indexed noConsensus);

    /// @notice Creates a confidential detective case for four investigators.
    /// @dev Generates encrypted probability weights, selects a hidden culprit,
    ///      corrupts one clue, and distributes two clues to each investigator.
    /// @param investigators The four unique investigator wallet addresses.
    /// @return caseId The ID assigned to the newly created case.
    function createCase(address[4] calldata investigators) external returns (uint256 caseId) {
        _validateInvestigators(investigators);

        caseId = nextCaseId;
        ++nextCaseId;
        CaseData storage game = cases[caseId];

        game.commitDeadline = uint64(block.timestamp + 30 minutes);

        for (uint8 i = 0; i < PLAYER_COUNT; ++i) {
            game.investigators[i] = investigators[i];
        }

        (game.culprit, game.probabilityHint, game.corruptedClue) = _generateCaseSecrets();

        FHE.allowThis(game.culprit);
        FHE.allowThis(game.corruptedClue);
        FHE.allowThis(game.probabilityHint);

        // Every investigator may decrypt the shared hint.
        for (uint8 i = 0; i < PLAYER_COUNT; ++i) {
            FHE.allow(game.probabilityHint, investigators[i]);
        }

        _generateAndAssignClues(game, caseId, investigators);

        game.started = true;

        emit CaseCreated(caseId);
    }

    /// @notice Generates eight encrypted clues and assigns two to each investigator.
    /// @param game Storage reference to the case.
    /// @param caseId ID of the case.
    /// @param investigators The four investigator wallet addresses.
    function _generateAndAssignClues(CaseData storage game, uint256 caseId, address[4] calldata investigators) private {
        for (uint8 i = 0; i < CLUE_COUNT; ++i) {
            ebool expected = FHE.asEbool(false);

            for (uint8 suspect = 0; suspect < PLAYER_COUNT; ++suspect) {
                if (_signatureHasBit(suspect, i)) {
                    expected = FHE.or(expected, FHE.eq(game.culprit, suspect));
                }
            }

            ebool tamperFlag = FHE.eq(game.corruptedClue, i);

            ebool encryptedClue = FHE.xor(expected, tamperFlag);

            game.clues[i] = encryptedClue;

            FHE.allowThis(encryptedClue);

            address assignedPlayer = investigators[i / 2];

            FHE.allow(encryptedClue, assignedPlayer);

            emit ClueAssigned(caseId, i, assignedPlayer);
        }
    }

    /// @notice Selects encrypted probability weights for the chosen profile.
    /// @param isAlpha True when the Alpha profile is selected.
    /// @param isBravo True when the Bravo profile is selected.
    /// @param isCharlie True when the Charlie profile is selected.
    /// @return a Encrypted weight for suspect A.
    /// @return b Encrypted weight for suspect B.
    /// @return c Encrypted weight for suspect C.
    function _selectProbabilityWeights(
        ebool isAlpha,
        ebool isBravo,
        ebool isCharlie
    ) private returns (euint16 a, euint16 b, euint16 c) {
        a = FHE.select(
            isAlpha,
            FHE.asEuint16(128),
            FHE.select(isBravo, FHE.asEuint16(120), FHE.select(isCharlie, FHE.asEuint16(90), FHE.asEuint16(88)))
        );

        b = FHE.select(
            isAlpha,
            FHE.asEuint16(64),
            FHE.select(isBravo, FHE.asEuint16(70), FHE.select(isCharlie, FHE.asEuint16(85), FHE.asEuint16(84)))
        );

        c = FHE.select(
            isAlpha,
            FHE.asEuint16(38),
            FHE.select(isBravo, FHE.asEuint16(40), FHE.select(isCharlie, FHE.asEuint16(50), FHE.asEuint16(52)))
        );
    }

    /// @notice Selects the culprit using encrypted thresholds and roll.
    /// @param roll Encrypted random roll in the range [0, 256).
    /// @param thresholdA Cumulative encrypted threshold for suspect A.
    /// @param thresholdB Cumulative encrypted threshold for suspect B.
    /// @param thresholdC Cumulative encrypted threshold for suspect C.
    /// @return culprit The encrypted selected culprit.
    function _selectCulprit(
        euint16 roll,
        euint16 thresholdA,
        euint16 thresholdB,
        euint16 thresholdC
    ) private returns (euint8 culprit) {
        culprit = FHE.asEuint8(3);

        culprit = FHE.select(FHE.lt(roll, thresholdC), FHE.asEuint8(2), culprit);

        culprit = FHE.select(FHE.lt(roll, thresholdB), FHE.asEuint8(1), culprit);

        culprit = FHE.select(FHE.lt(roll, thresholdA), FHE.asEuint8(0), culprit);
    }

    /// @notice Generates the encrypted culprit, probability hint, and corrupted clue.
    /// @dev Keeps the selected profile, weights, roll, and outcome confidential.
    /// @return culprit The encrypted selected culprit.
    /// @return probabilityHint The encrypted broad probability hint.
    /// @return corruptedClue The encrypted index of the corrupted clue.
    function _generateCaseSecrets() private returns (euint8 culprit, euint8 probabilityHint, euint8 corruptedClue) {
        // SECRET 1: Select one of four probability profiles.
        euint8 profile = FHE.randEuint8(4);

        ebool isAlpha = FHE.eq(profile, 0);
        ebool isBravo = FHE.eq(profile, 1);
        ebool isCharlie = FHE.eq(profile, 2);

        // SECRET 2: Prepare encrypted probability weights.
        (euint16 a, euint16 b, euint16 c) = _selectProbabilityWeights(isAlpha, isBravo, isCharlie);

        // SECRET 3: Calculate cumulative encrypted thresholds.
        euint16 thresholdA = a;
        euint16 thresholdB = FHE.add(a, b);
        euint16 thresholdC = FHE.add(thresholdB, c);

        // SECRET 4: Generate an encrypted random roll [0, 256).
        euint16 roll = FHE.randEuint16(256);

        // SECRET 5: Select the culprit without revealing the roll.
        culprit = _selectCulprit(roll, thresholdA, thresholdB, thresholdC);

        // SECRET 6: Generate the encrypted intelligence hint.
        ebool clearLead = FHE.or(isAlpha, isBravo);

        probabilityHint = FHE.select(clearLead, FHE.asEuint8(0), FHE.asEuint8(1));

        // Secretly select exactly one corrupted clue.
        corruptedClue = FHE.randEuint8(8);
    }

    /// @notice Retrieves a clue assigned to the caller.
    /// @param caseId ID of the case.
    /// @param clueIndex Index of the requested clue (0-7).
    /// @return The encrypted clue assigned to the caller.
    function getMyClue(uint256 caseId, uint8 clueIndex) external view returns (ebool) {
        CaseData storage game = cases[caseId];

        if (!game.started) revert CaseNotFound();
        if (clueIndex > CLUE_COUNT - 1) revert InvalidClue();

        if (game.investigators[clueIndex / 2] != msg.sender) {
            revert NotYourClue();
        }

        return game.clues[clueIndex];
    }

    /// @notice Retrieves the shared encrypted intelligence hint.
    /// @param caseId ID of the case.
    /// @return The encrypted probability hint available to investigators.
    function getMyHint(uint256 caseId) external view returns (euint8) {
        CaseData storage game = cases[caseId];

        if (!game.started) revert CaseNotFound();
        if (!_isInvestigator(game, msg.sender)) revert NotInvestigator();

        return game.probabilityHint;
    }

    /// @notice Submits a hidden vote commitment during the commitment phase.
    /// @dev Starts the reveal phase after all four investigators have committed.
    /// @param caseId ID of the case.
    /// @param commitment Hash of the investigator's secret vote and salt.
    function commitVote(uint256 caseId, bytes32 commitment) external {
        CaseData storage game = cases[caseId];

        if (!game.started) revert CaseNotFound();
        _validateCommitVote(game, commitment);
        uint8 voterIndex = _getInvestigatorIndex(game, msg.sender);
        if (game.hasCommitted[voterIndex]) revert AlreadyCommitted();

        game.voteCommitments[voterIndex] = commitment;
        game.hasCommitted[voterIndex] = true;
        ++game.commitCount;

        emit VoteCommitted(caseId, msg.sender);

        if (game.commitCount == PLAYER_COUNT) {
            game.revealPhaseStarted = true;
            game.revealDeadline = uint64(block.timestamp + 30 minutes);
            emit RevealPhaseStarted(caseId, game.revealDeadline);
        }
    }

    /// @notice Reveals a vote and verifies it against the investigator's commitment.
    /// @dev Finalizes the accusation when at least three investigators agree.
    /// @param caseId ID of the case.
    /// @param suspectGuess Suspect selected by the investigator.
    /// @param corruptedClueGuess Index of the suspected corrupted clue.
    /// @param salt Secret salt used when creating the commitment.
    function revealVote(uint256 caseId, uint8 suspectGuess, uint8 corruptedClueGuess, bytes32 salt) external {
        CaseData storage game = cases[caseId];

        if (!game.started) revert CaseNotFound();
        _validateRevealVote(game, suspectGuess, corruptedClueGuess);

        uint8 voterIndex = _getInvestigatorIndex(game, msg.sender);

        _validateRevealCommitment(game, voterIndex, caseId, suspectGuess, corruptedClueGuess, salt, msg.sender);

        _recordRevealAndCheckConsensus(game, caseId, voterIndex, suspectGuess, corruptedClueGuess);
    }

    /// @notice Closes voting if all four investigators do not commit in time.
    /// @param caseId ID of the case to close.
    function expireCommitPhase(uint256 caseId) external {
        CaseData storage game = cases[caseId];

        if (!game.started) revert CaseNotFound();
        if (game.votingClosed) revert VotingIsClosed();
        if (game.commitCount > PLAYER_COUNT - 1) revert AllPlayersCommitted();
        if (!(block.timestamp > game.commitDeadline)) revert CommitPhaseActive();

        game.votingClosed = true;
        game.noConsensus = true;

        emit VotingClosed(caseId, true);
    }

    /// @notice Closes voting if the reveal window expires without consensus.
    /// @param caseId ID of the case to close.
    function expireRevealPhase(uint256 caseId) external {
        CaseData storage game = cases[caseId];

        if (!game.started) revert CaseNotFound();
        if (game.votingClosed) revert VotingIsClosed();
        if (!game.revealPhaseStarted) revert RevealPhaseNotStarted();
        if (game.revealCount > PLAYER_COUNT - 1) revert AllPlayersRevealed();
        if (!(block.timestamp > game.revealDeadline)) revert RevealPhaseActive();

        game.votingClosed = true;
        game.noConsensus = true;

        emit VotingClosed(caseId, true);
    }

    /// @notice Records a revealed vote and checks whether the team reached consensus.
    /// @param game Storage reference to the case.
    /// @param caseId ID of the case.
    /// @param voterIndex Investigator's index in the case.
    /// @param suspectGuess Suspect selected by the investigator.
    /// @param corruptedClueGuess Suspected corrupted clue index.
    function _recordRevealAndCheckConsensus(
        CaseData storage game,
        uint256 caseId,
        uint8 voterIndex,
        uint8 suspectGuess,
        uint8 corruptedClueGuess
    ) private {
        game.hasRevealed[voterIndex] = true;
        game.votedSuspects[voterIndex] = suspectGuess;
        game.votedClues[voterIndex] = corruptedClueGuess;
        ++game.revealCount;

        emit VoteRevealed(caseId, msg.sender, suspectGuess, corruptedClueGuess);

        uint8 matchingVotes;

        for (uint8 i = 0; i < PLAYER_COUNT; ++i) {
            if (
                game.hasRevealed[i] && game.votedSuspects[i] == suspectGuess && game.votedClues[i] == corruptedClueGuess
            ) {
                ++matchingVotes;
            }
        }

        if (matchingVotes > 2) {
            _finalizeAccusation(game, caseId, suspectGuess, corruptedClueGuess);
        } else if (game.revealCount == PLAYER_COUNT) {
            game.votingClosed = true;
            game.noConsensus = true;
            emit VotingClosed(caseId, true);
        }
    }

    /// @notice Creates the encrypted verdict after three matching votes.
    /// @dev Compares the submitted accusation against the encrypted culprit
    ///      and corrupted clue without revealing either secret.
    /// @param game Storage reference to the case being finalized.
    /// @param caseId ID of the case.
    /// @param suspectGuess Suspect agreed upon by the investigators.
    /// @param corruptedClueGuess Clue index agreed upon by the investigators.
    function _finalizeAccusation(
        CaseData storage game,
        uint256 caseId,
        uint8 suspectGuess,
        uint8 corruptedClueGuess
    ) internal {
        if (game.accusationSubmitted) revert AccusationAlreadySubmitted();

        game.accusationSubmitted = true;
        game.votingClosed = true;

        ebool suspectCorrect = FHE.eq(game.culprit, suspectGuess);
        ebool clueCorrect = FHE.eq(game.corruptedClue, corruptedClueGuess);

        game.verdict = FHE.and(suspectCorrect, clueCorrect);

        FHE.allowThis(game.verdict);
        FHE.makePubliclyDecryptable(game.verdict);

        emit AccusationSubmitted(caseId, FHE.toBytes32(game.verdict));
        emit VotingClosed(caseId, false);
    }

    /// @notice Verifies the public-decryption proof and records the case result.
    /// @dev Uses Zama's signature verification before accepting the clear verdict.
    /// @param caseId ID of the case.
    /// @param abiEncodedClearResult ABI-encoded decrypted boolean verdict.
    /// @param decryptionProof Proof authenticating the public decryption.
    function resolveCase(
        uint256 caseId,
        bytes calldata abiEncodedClearResult,
        bytes calldata decryptionProof
    ) external {
        CaseData storage game = cases[caseId];

        if (!game.accusationSubmitted) revert NoAccusation();
        if (game.resolved) revert AlreadyResolved();

        bytes32[] memory handles = new bytes32[](1);

        handles[0] = FHE.toBytes32(game.verdict);

        FHE.checkSignatures(handles, abiEncodedClearResult, decryptionProof);

        bool result = abi.decode(abiEncodedClearResult, (bool));

        game.resolved = true;
        game.won = result;

        emit CaseResolved(caseId, result);
    }

    /// @notice Returns the current case progress and final outcome.
    /// @param caseId ID of the case.
    /// @return started Whether the case has been created.
    /// @return accusationSubmitted Whether the team accusation was submitted.
    /// @return resolved Whether the encrypted verdict was verified.
    /// @return won Whether the investigators solved the case correctly.
    function getCaseStatus(
        uint256 caseId
    ) external view returns (bool started, bool accusationSubmitted, bool resolved, bool won) {
        CaseData storage game = cases[caseId];

        return (game.started, game.accusationSubmitted, game.resolved, game.won);
    }

    /// @notice Returns the current team voting progress.
    /// @param caseId ID of the case.
    /// @return commitCount Number of investigators who committed.
    /// @return revealCount Number of investigators who revealed.
    /// @return commitDeadline Timestamp when the commitment phase expires.
    /// @return revealDeadline Timestamp when the reveal phase expires.
    /// @return revealPhaseStarted Whether the reveal phase has started.
    /// @return votingClosed Whether voting has closed.
    /// @return noConsensus Whether voting closed without consensus.
    function getVotingStatus(
        uint256 caseId
    )
        external
        view
        returns (
            uint8 commitCount,
            uint8 revealCount,
            uint64 commitDeadline,
            uint64 revealDeadline,
            bool revealPhaseStarted,
            bool votingClosed,
            bool noConsensus
        )
    {
        CaseData storage game = cases[caseId];

        if (!game.started) revert CaseNotFound();

        return (
            game.commitCount,
            game.revealCount,
            game.commitDeadline,
            game.revealDeadline,
            game.revealPhaseStarted,
            game.votingClosed,
            game.noConsensus
        );
    }

    /// @notice Returns the four investigator addresses assigned to a case.
    /// @param caseId ID of the case.
    /// @return The four investigator wallet addresses.
    function getInvestigators(uint256 caseId) external view returns (address[4] memory) {
        if (!cases[caseId].started) revert CaseNotFound();

        return cases[caseId].investigators;
    }

    /// @notice Validates whether a vote commitment can be submitted.
    /// @param game Storage reference to the case.
    /// @param commitment Hash submitted by the investigator.
    function _validateCommitVote(CaseData storage game, bytes32 commitment) private view {
        if (game.votingClosed) revert VotingIsClosed();
        if (game.accusationSubmitted) revert AccusationAlreadySubmitted();
        if (block.timestamp > game.commitDeadline) revert CommitPhaseEnded();
        if (commitment == bytes32(0)) revert EmptyCommitment();
    }

    /// @notice Finds the investigator's position in a case.
    /// @param game Storage reference to the case.
    /// @param account Wallet address to find.
    /// @return The investigator's index.
    function _getInvestigatorIndex(CaseData storage game, address account) private view returns (uint8) {
        for (uint8 i = 0; i < PLAYER_COUNT; ++i) {
            if (game.investigators[i] == account) {
                return i;
            }
        }

        revert NotInvestigator();
    }

    /// @notice Validates the reveal phase and submitted guesses.
    /// @param game Storage reference to the case.
    /// @param suspectGuess Suspect selected by the investigator.
    /// @param corruptedClueGuess Suspected corrupted clue index.
    function _validateRevealVote(CaseData storage game, uint8 suspectGuess, uint8 corruptedClueGuess) private view {
        if (game.votingClosed) revert VotingIsClosed();
        if (game.accusationSubmitted) revert AccusationAlreadySubmitted();
        if (!game.revealPhaseStarted) revert RevealPhaseNotStarted();
        if (block.timestamp > game.revealDeadline) revert RevealPhaseEnded();
        if (suspectGuess > PLAYER_COUNT - 1) revert InvalidSuspect();
        if (corruptedClueGuess > CLUE_COUNT - 1) revert InvalidClue();
    }

    /// @notice Verifies that an investigator's reveal matches their commitment.
    /// @param game Storage reference to the case.
    /// @param voterIndex Investigator's index in the case.
    /// @param caseId ID of the case.
    /// @param suspectGuess Revealed suspect selection.
    /// @param corruptedClueGuess Revealed corrupted clue index.
    /// @param salt Secret salt used for the commitment.
    /// @param voter Wallet address of the investigator.
    function _validateRevealCommitment(
        CaseData storage game,
        uint8 voterIndex,
        uint256 caseId,
        uint8 suspectGuess,
        uint8 corruptedClueGuess,
        bytes32 salt,
        address voter
    ) private view {
        if (!game.hasCommitted[voterIndex]) revert NoCommitmentFound();
        if (game.hasRevealed[voterIndex]) revert AlreadyRevealed();

        bytes32 expectedCommitment = keccak256(
            abi.encode(caseId, suspectGuess, corruptedClueGuess, salt, voter, address(this), block.chainid)
        );

        if (expectedCommitment != game.voteCommitments[voterIndex]) {
            revert CommitmentMismatch();
        }
    }

    /// @notice Validates the four investigator addresses.
    /// @dev Rejects zero addresses and duplicate investigators.
    /// @param investigators The four proposed investigator wallet addresses.
    function _validateInvestigators(address[4] calldata investigators) private pure {
        for (uint8 i = 0; i < PLAYER_COUNT; ++i) {
            if (investigators[i] == address(0)) {
                revert InvalidInvestigator();
            }

            for (uint8 j = 0; j < i; ++j) {
                if (investigators[i] == investigators[j]) {
                    revert DuplicateInvestigator();
                }
            }
        }
    }

    /// @notice Checks whether an address belongs to a case investigator.
    /// @param game Storage reference to the case.
    /// @param account Wallet address to check.
    /// @return True if the address is one of the four investigators.
    function _isInvestigator(CaseData storage game, address account) private view returns (bool) {
        for (uint8 i = 0; i < PLAYER_COUNT; ++i) {
            if (game.investigators[i] == account) {
                return true;
            }
        }

        return false;
    }

    /// @notice Returns the expected clue bit for a suspect.
    /// @dev Codebook: 0xF0, 0xCC, 0xAA, 0x0F.
    /// @param suspect Suspect index (0-3).
    /// @param clueIndex Clue index (0-7).
    /// @return True if the suspect's signature has a set bit at that index.
    function _signatureHasBit(uint8 suspect, uint8 clueIndex) private pure returns (bool) {
        if (suspect == 0) return clueIndex > 3;

        if (suspect == 1) {
            return clueIndex == 2 || clueIndex == 3 || clueIndex == 6 || clueIndex == 7;
        }

        if (suspect == 2) return clueIndex % 2 == 1;

        if (suspect == 3) return clueIndex < 4;

        return false;
    }
}
