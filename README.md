# REDACTED — THE CASEFILE

**Some truths are better left encrypted.**

REDACTED — THE CASEFILE is an experimental confidential gaming project built with Solidity and [Zama FHEVM](https://www.zama.org/).

It explores how Fully Homomorphic Encryption can enable interactive experiences where sensitive information remains encrypted while the underlying application processes it.

## About the Project

REDACTED brings privacy-preserving technology into the world of cooperative detective gaming.

Players enter a classified investigation where information must be examined, interpreted, and used without unnecessarily exposing confidential game data.

The project explores a simple idea:

**Can people solve a mystery without having access to every secret behind it?**

## Privacy-Preserving Technology

The project uses Zama FHEVM to explore encrypted computation on-chain.

Its implementation focuses on:

- Encrypted game-state processing.
- Controlled access to confidential information.
- Privacy-aware player interactions.
- Verifiable outcome resolution.

Further implementation details are available in the source code.

## Technology Stack

- Solidity
- Zama FHEVM
- Hardhat
- TypeScript
- Ethers.js
- Node.js

## Getting Started

### Prerequisites

- Node.js 20 or higher
- npm
- Git

### Installation

```bash
git clone https://github.com/kimyee1/redacted-casefile.git
cd redacted-casefile
npm install
```

### Compile

```bash
npm run compile
```

### Run Tests

```bash
npm test
```

### Run Code Quality Checks

```bash
npm run lint:sol
npm run lint:ts
npm run prettier:check
```

## Development Status

The smart contract foundation and automated test suite have been implemented.

The project is undergoing continued development, including frontend integration, gameplay testing, and deployment preparation.

## Security Notice

This project is experimental software and has not undergone a formal independent security audit.

It is intended for development and demonstration purposes. It should not be used to protect real-world sensitive information.

## Repository

[GitHub — REDACTED: THE CASEFILE](https://github.com/kimyee1/redacted-casefile)

## Acknowledgements

Built with [Zama FHEVM](https://www.zama.org/) and the [FHEVM Hardhat Template](https://github.com/zama-ai/fhevm-hardhat-template).

---

**REDACTED — THE CASEFILE**

*Four investigators. One mystery. Secrets remain encrypted.*
