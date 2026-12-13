import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedCasefile = await deploy("RedactedCasefile", {
    from: deployer,
    log: true,
  });

  console.log("REDACTED Casefile contract:", deployedCasefile.address);
};

export default func;
func.id = "deploy_redactedCasefile";
func.tags = ["RedactedCasefile"];
