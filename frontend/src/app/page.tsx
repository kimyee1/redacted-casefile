"use client";

import { useState } from "react";

const suspects = [
  {
    id: "00",
    name: "Dr. Elias Voss",
    role: "CHIEF BOTANIST",
    initials: "EV",
    image: "/images/elias-voss.png",
    description:
      "Responsible for the orchid's cultivation and nutrient formula.",
    background:
      "Voss managed the Aurelian Orchid's biological research. He had legitimate access to its nutrient formula and specimen records.",
    detail: "BOTANICAL RESEARCH",
  },
  {
    id: "01",
    name: "Mara Quinn",
    role: "ESTATE MANAGER",
    initials: "MQ",
    image: "/images/mara-quinn.png",
    description:
      "Controlled specimen records and administrative access.",
    background:
      "Quinn oversaw estate operations, staff schedules and the foundation's administrative records.",
    detail: "ESTATE OPERATIONS",
  },
  {
    id: "02",
    name: "Julian Cross",
    role: "HEAD OF SECURITY",
    initials: "JC",
    image: "/images/julian-cross.png",
    description:
      "Responsible for surveillance and maintenance access.",
    background:
      "Cross supervised security personnel, surveillance systems and restricted maintenance areas.",
    detail: "SECURITY DIVISION",
  },
  {
    id: "03",
    name: "Celeste Rowan",
    role: "FOUNDATION TRUSTEE",
    initials: "CR",
    image: "/images/celeste-rowan.png",
    description:
      "Principal sponsor of the private botanical exhibition.",
    background:
      "Rowan funded the exhibition and held considerable influence over the foundation's private collection.",
    detail: "FOUNDATION BOARD",
  },
];

const evidence = [
  {
    name: "Private east-door key access",
    category: "ACCESS RECORD",
    description:
      "A record concerning access to the restricted east entrance of the Glasshouse.",
  },
  {
    name: "Service-tunnel access",
    category: "FACILITY RECORD",
    description:
      "A restricted access record associated with the underground service passage.",
  },
  {
    name: "Irrigation override knowledge",
    category: "TECHNICAL RECORD",
    description:
      "Information concerning the Glasshouse irrigation override schedule.",
  },
  {
    name: "After-hours authorization",
    category: "SECURITY RECORD",
    description:
      "An authorization record relating to access outside normal exhibition hours.",
  },
  {
    name: "Nutrient concentrate access",
    category: "LABORATORY RECORD",
    description:
      "A record concerning access to the orchid's specialist nutrient concentrate.",
  },
  {
    name: "Maintenance-bay access",
    category: "FACILITY RECORD",
    description:
      "A restricted record concerning the Glasshouse maintenance bay.",
  },
  {
    name: "Specimen ledger access",
    category: "ARCHIVE RECORD",
    description:
      "A record concerning access to the foundation's specimen ledger.",
  },
  {
    name: "Internal staff radio access",
    category: "COMMUNICATION RECORD",
    description:
      "A record concerning access to the internal staff radio network.",
  },
];

export default function Home() {
  const [selectedSuspect, setSelectedSuspect] = useState<number | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<number | null>(null);
  const [completedEvidence, setCompletedEvidence] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState("suspects");

  const inspectEvidence = (index: number) => {
    setSelectedEvidence(index);
    setCompletedEvidence((current) =>
      current.includes(index) ? current : [...current, index],
    );
  };

  const closePanels = () => {
    setSelectedSuspect(null);
    setSelectedEvidence(null);
  };

  return (
    <main className="game-shell">
      <div className="top-line" />

      <header className="game-header">
        <a href="#" className="brand">
          <span className="brand-mark">R</span>
          <span>
            <strong>REDACTED</strong>
            <small>THE CASEFILE</small>
          </span>
        </a>

        <div className="header-case">
          <span className="status-dot" />
          CASE 001 <span>/</span> ACTIVE INVESTIGATION
        </div>

        <div className="header-right">
          <span className="network-dot" />
          <span className="network-label">WALLET NOT CONNECTED</span>
          <button className="connect-button" disabled>
            CONNECT WALLET
          </button>
        </div>
      </header>

      <div className="game-layout">
        <aside className="game-sidebar">
          <div className="sidebar-label">INVESTIGATION MENU</div>

          <button
            className={`sidebar-link ${activeTab === "suspects" ? "selected" : ""}`}
            onClick={() => {
              setActiveTab("suspects");
              closePanels();
            }}
          >
            <span>◈</span> SUSPECT DOSSIERS
          </button>

          <button
            className={`sidebar-link ${activeTab === "evidence" ? "selected" : ""}`}
            onClick={() => {
              setActiveTab("evidence");
              closePanels();
            }}
          >
            <span>▣</span> EVIDENCE ARCHIVE
          </button>

          <button
            className={`sidebar-link ${activeTab === "voting" ? "selected" : ""}`}
            onClick={() => {
              setActiveTab("voting");
              closePanels();
            }}
          >
            <span>⚖</span> FINAL ACCUSATION
          </button>

          <div className="sidebar-case">
            <div className="sidebar-label">CURRENT CASE</div>
            <strong>THE GLASSHOUSE INCIDENT</strong>
            <p>Four investigators. Eight sealed clues. One altered truth.</p>
            <span className="case-id">FILE REF: RC-001-2026</span>
          </div>

          <div className="sidebar-footer">
            CLASSIFIED ACCESS
            <br />
            <span>SECURE INVESTIGATION ENVIRONMENT</span>
          </div>
        </aside>

        <section className="game-main">
          <div className="game-topbar">
            <div>
              <span className="breadcrumb">ARCHIVES / ACTIVE CASES / 001</span>
              <h1>THE GLASSHOUSE INCIDENT<span>.</span></h1>
              <p>
                AURELIAN ORCHID — MISSING FROM A SECURE RESEARCH GREENHOUSE
              </p>
            </div>
            <div className="case-seal">
              <span>CASE</span>
              <strong>001</strong>
              <small>CLASSIFIED</small>
            </div>
          </div>

          <div className="mission-banner">
            <div className="mission-icon">!</div>
            <div>
              <span>YOUR OBJECTIVE</span>
              <strong>
                Identify the culprit and determine which evidence record has
                been corrupted.
              </strong>
              <p>
                Investigators receive private clues. Do not assume that every
                record tells the complete story.
              </p>
            </div>
            <div className="mission-status">INVESTIGATION OPEN</div>
          </div>

          <div className="hud-grid">
            <div className="hud-card">
              <span>PERSONS OF INTEREST</span>
              <strong>04</strong>
              <small>IDENTIFIED SUSPECTS</small>
            </div>
            <div className="hud-card">
              <span>SEALED EVIDENCE</span>
              <strong>08</strong>
              <small>PRIVATE RECORDS</small>
            </div>
            <div className="hud-card">
              <span>RECORDS INSPECTED</span>
              <strong>{String(completedEvidence.length).padStart(2, "0")}/08</strong>
              <small>LOCAL DEMO PROGRESS</small>
            </div>
            <div className="hud-card">
              <span>INVESTIGATION STATUS</span>
              <strong className="hud-open">OPEN</strong>
              <small>AWAITING ACCUSATION</small>
            </div>
          </div>

          <div className="workspace-heading">
            <div>
              <span className="eyebrow">CASE OPERATIONS</span>
              <h2>
                {activeTab === "suspects"
                  ? "PERSONS OF INTEREST"
                  : activeTab === "evidence"
                    ? "FORENSIC EVIDENCE"
                    : "FINAL ACCUSATION"}
              </h2>
            </div>
            <span className="workspace-count">
              {activeTab === "suspects"
                ? "04 SUBJECTS"
                : activeTab === "evidence"
                  ? "08 RECORDS"
                  : "VOTING PROTOCOL"}
            </span>
          </div>

          {activeTab === "suspects" && (
            <div className="suspect-grid">
              {suspects.map((suspect, index) => (
                <button
                  className={`suspect-card ${selectedSuspect === index ? "suspect-active" : ""}`}
                  key={suspect.id}
                  onClick={() => {
                    setSelectedEvidence(null);
                    setSelectedSuspect(
                      selectedSuspect === index ? null : index,
                    );
                  }}
                >
                  <div className="suspect-card-top">
                    <span>SUBJECT {suspect.id}</span>
                    <span>◈</span>
                  </div>
                  <div
  className="suspect-portrait"
  style={{
    backgroundImage: `url(${suspect.image})`,
    backgroundSize: "cover",
    backgroundPosition: "center 30%",
  }}
>
  
  <small>IDENTITY VERIFIED</small>
</div>
                  <div className="suspect-info">
                    <span className="suspect-role">{suspect.role}</span>
                    <strong>{suspect.name}</strong>
                    <p>{suspect.description}</p>
                  </div>
                  <div className="suspect-footer">
                    <span>OPEN DOSSIER</span>
                    <span>↗</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {activeTab === "evidence" && (
            <div className="evidence-grid">
              {evidence.map((item, index) => (
                <button
                  className={`evidence-card ${completedEvidence.includes(index) ? "evidence-inspected" : ""}`}
                  key={item.name}
                  onClick={() => inspectEvidence(index)}
                >
                  <span className="evidence-number">
                    RECORD {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="evidence-lock">
                    {completedEvidence.includes(index) ? "✓" : "▣"}
                  </span>
                  <strong>{item.name}</strong>
                  <span className="sealed-label">
                    {completedEvidence.includes(index)
                      ? "FILE DESCRIPTION INSPECTED"
                      : "OPEN RECORD →"}
                  </span>
                </button>
              ))}
            </div>
          )}

          {activeTab === "voting" && (
            <div className="voting-panel">
              <span className="eyebrow">INVESTIGATOR PROTOCOL</span>
              <h3>THE FINAL ACCUSATION</h3>
              <p>
                A case resolution requires investigator agreement. Each
                investigator must commit to a decision before the reveal
                phase begins.
              </p>
              <div className="voting-warning">
                <span>▣</span>
                <div>
                  <strong>ON-CHAIN VOTING NOT CONNECTED</strong>
                  <small>
                    This interface is a local preview. No votes have been
                    submitted to the smart contract.
                  </small>
                </div>
              </div>
              <p className="voting-note">
                The voting interface will be connected to the confidential
                commit-and-reveal contract after wallet and encryption
                integration.
              </p>
            </div>
          )}

          {selectedSuspect !== null && activeTab === "suspects" && (
            <div className="detail-panel">
              <div className="detail-heading">
                <div>
                  <span className="eyebrow">CLASSIFIED PERSONNEL FILE</span>
                  <h3>{suspects[selectedSuspect].name}</h3>
                </div>
                <button onClick={() => setSelectedSuspect(null)}>✕ CLOSE</button>
              </div>
              <div className="detail-content">
                <div
  className="detail-portrait"
  style={{
    backgroundImage: `url(${suspects[selectedSuspect].image})`,
  }}
  role="img"
  aria-label={suspects[selectedSuspect].name}
/>
                <div>
                  <span className="suspect-role">
                    {suspects[selectedSuspect].role}
                  </span>
                  <p>{suspects[selectedSuspect].background}</p>
                  <small>
                    DIVISION: {suspects[selectedSuspect].detail}
                  </small>
                </div>
              </div>
              <div className="detail-disclaimer">
                SUBJECT STATUS: PERSON OF INTEREST — NO FINDING OF GUILT
              </div>
            </div>
          )}

          {selectedEvidence !== null && activeTab === "evidence" && (
            <div className="detail-panel">
              <div className="detail-heading">
                <div>
                  <span className="eyebrow">
                    FORENSIC ARCHIVE / RECORD{" "}
                    {String(selectedEvidence + 1).padStart(2, "0")}
                  </span>
                  <h3>{evidence[selectedEvidence].name}</h3>
                </div>
                <button onClick={() => setSelectedEvidence(null)}>
                  ✕ CLOSE
                </button>
              </div>
              <div className="evidence-detail">
                <span className="evidence-detail-icon">▣</span>
                <div>
                  <span className="suspect-role">
                    {evidence[selectedEvidence].category}
                  </span>
                  <p>{evidence[selectedEvidence].description}</p>
                  <small>
                    This is a public record description, not the encrypted
                    clue value.
                  </small>
                </div>
              </div>
              <div className="detail-disclaimer">
                ENCRYPTED CLUE VALUE: NOT DECRYPTED IN THIS PREVIEW
              </div>
            </div>
          )}

          <div className="bottom-objective">
            <div>
              <span className="eyebrow">REMEMBER YOUR MANDATE</span>
              <strong>Trust nothing until it is verified.</strong>
              <p>
                Four investigators. One mystery. Secrets remain encrypted.
              </p>
            </div>
            <span className="objective-seal">R</span>
          </div>

          <footer className="game-footer">
            <span>REDACTED — THE CASEFILE</span>
            <span>CONFIDENTIAL GAMING EXPERIMENT · ZAMA FHEVM</span>
            <span>CASE 001</span>
          </footer>
        </section>
      </div>
    </main>
  );
}
