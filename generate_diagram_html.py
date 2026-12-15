import os
import subprocess

html_content = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
  body {
    width: 1920px;
    height: 1080px;
    background-color: #f8fafc;
    background-image: radial-gradient(#cbd5e1 1.5px, transparent 1.5px);
    background-size: 24px 24px;
    overflow: hidden;
    position: relative;
    color: #1e293b;
  }

  /* Top Navigation Bar */
  .top-navbar {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 60px;
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 28px;
    z-index: 100;
    box-shadow: 0 1px 3px rgba(0,0,0,0.04);
  }
  .nav-left {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .logo-box {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 700;
    font-size: 18px;
    color: #0f172a;
  }
  .logo-icon {
    width: 32px;
    height: 32px;
    background: linear-gradient(135deg, #0f62fe 0%, #8a3ffc 100%);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 16px;
    font-weight: bold;
    box-shadow: 0 2px 6px rgba(15, 98, 254, 0.3);
  }
  .flow-title {
    font-size: 15px;
    font-weight: 600;
    color: #334155;
    padding-left: 14px;
    border-left: 1px solid #e2e8f0;
  }
  .status-badge {
    background: #ecfdf5;
    color: #059669;
    border: 1px solid #a7f3d0;
    border-radius: 14px;
    padding: 3px 10px;
    font-size: 12px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .status-badge::before {
    content: '';
    width: 7px;
    height: 7px;
    background: #10b981;
    border-radius: 50%;
  }

  .nav-center {
    display: flex;
    align-items: center;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 4px;
    gap: 4px;
  }
  .nav-tab {
    padding: 6px 16px;
    font-size: 13px;
    font-weight: 500;
    color: #64748b;
    border-radius: 6px;
    cursor: pointer;
  }
  .nav-tab.active {
    background: #ffffff;
    color: #0f172a;
    font-weight: 600;
    box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  }

  .nav-right {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .btn-secondary {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    color: #334155;
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 600;
  }
  .btn-playground {
    background: linear-gradient(135deg, #0f62fe 0%, #0043ce 100%);
    border: none;
    color: #ffffff;
    padding: 8px 18px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
    box-shadow: 0 2px 6px rgba(15, 98, 254, 0.25);
  }

  /* Node Cards */
  .node {
    position: absolute;
    background: #ffffff;
    border-radius: 14px;
    border: 1px solid #e2e8f0;
    box-shadow: 0 10px 20px -3px rgba(0,0,0,0.07), 0 4px 6px -2px rgba(0,0,0,0.03);
    z-index: 10;
  }
  .node-header {
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid #f1f5f9;
  }
  .node-title-group {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .node-icon {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    color: #fff;
  }
  .icon-input { background: #0284c7; }
  .icon-agent { background: #8a3ffc; }
  .icon-tool { background: #ea580c; }
  .icon-output { background: #059669; }

  .node-title {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
  }
  .node-badge {
    font-size: 10px;
    padding: 3px 8px;
    border-radius: 4px;
    background: #f1f5f9;
    color: #475569;
    font-weight: 700;
    letter-spacing: 0.3px;
  }
  .node-badge.ibm {
    background: #edf5ff;
    color: #0043ce;
    border: 1px solid #d0e2ff;
  }

  .node-body {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* Port Rows inside card */
  .port-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #f8fafc;
    border: 1px solid #f1f5f9;
    border-radius: 6px;
    padding: 6px 10px;
    position: relative;
  }
  .port-label-text {
    font-size: 11px;
    font-weight: 600;
    color: #475569;
  }
  .port-dot-left {
    position: absolute;
    left: -22px;
    top: 50%;
    transform: translateY(-50%);
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ffffff;
    border: 3px solid #8a3ffc;
    box-shadow: 0 0 0 2px rgba(138, 63, 252, 0.2);
  }
  .port-dot-right {
    position: absolute;
    right: -22px;
    top: 50%;
    transform: translateY(-50%);
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ffffff;
    border: 3px solid #8a3ffc;
    box-shadow: 0 0 0 2px rgba(138, 63, 252, 0.2);
  }
  .port-dot-tool {
    border-color: #ea580c;
    box-shadow: 0 0 0 2px rgba(234, 88, 12, 0.2);
  }
  .port-dot-blue {
    border-color: #0284c7;
    box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.2);
  }
  .port-dot-green {
    border-color: #059669;
    box-shadow: 0 0 0 2px rgba(5, 150, 105, 0.2);
  }

  .field-group {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .field-label {
    font-size: 10px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .field-input {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 12px;
    color: #1e293b;
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  }
  .field-textarea {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 7px 10px;
    font-size: 11px;
    color: #334155;
    line-height: 1.45;
  }

  /* SVG Canvas for Wires */
  svg.canvas-wires {
    position: absolute;
    top: 0;
    left: 0;
    width: 1920px;
    height: 1080px;
    pointer-events: none;
    z-index: 5;
  }

  /* Overlay Branding Tag */
  .watermark {
    position: absolute;
    bottom: 24px;
    right: 32px;
    background: rgba(255, 255, 255, 0.98);
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    padding: 10px 20px;
    display: flex;
    align-items: center;
    gap: 14px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.08);
    z-index: 50;
  }
  .watermark-text {
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
  }
  .watermark-sub {
    font-size: 11px;
    color: #64748b;
  }
</style>
</head>
<body>

  <!-- Top Bar -->
  <div class="top-navbar">
    <div class="nav-left">
      <div class="logo-box">
        <div class="logo-icon">&#x2699;</div>
        <span>Langflow</span>
      </div>
      <div class="flow-title">Library AI Multi-Agent Orchestrator (IBM Granite + watsonx.ai)</div>
      <div class="status-badge">Compiled & Ready</div>
    </div>
    <div class="nav-center">
      <div class="nav-tab">&lt; Code</div>
      <div class="nav-tab active">Controls</div>
      <div class="nav-tab">&gt; Tool Mode</div>
      <div class="nav-tab">&#x1F50D; 100%</div>
    </div>
    <div class="nav-right">
      <button class="btn-secondary">&#x2912; Export JSON</button>
      <button class="btn-playground">&#x25B6; Playground</button>
    </div>
  </div>

  <!-- SVG Wires connecting nodes cleanly -->
  <svg class="canvas-wires">
    <defs>
      <filter id="shadow" x="-10%" y="-10%" width="130%" height="130%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.15" />
      </filter>
    </defs>

    <!-- Chat Input (285, 332) -> Agent 1 Query In (369, 237) -->
    <path d="M 285 332 C 327 332, 327 237, 369 237" fill="none" stroke="#0284c7" stroke-width="3" filter="url(#shadow)" />

    <!-- Tool 1 Output (530, 620) -> Agent 1 Tools In (369, 280) -->
    <path d="M 530 620 C 530 500, 320 500, 320 280 L 369 280" fill="none" stroke="#ea580c" stroke-width="2.5" stroke-dasharray="6 4" filter="url(#shadow)" />

    <!-- Agent 1 Out (701, 237) -> Agent 2 In (764, 237) -->
    <path d="M 701 237 C 732 237, 732 237, 764 237" fill="none" stroke="#8a3ffc" stroke-width="3" filter="url(#shadow)" />

    <!-- Tool 2 Output (925, 620) -> Agent 2 Tools In (764, 280) -->
    <path d="M 925 620 C 925 500, 715 500, 715 280 L 764 280" fill="none" stroke="#ea580c" stroke-width="2.5" stroke-dasharray="6 4" filter="url(#shadow)" />

    <!-- Agent 2 Out (1096, 237) -> Agent 3 In (1159, 237) -->
    <path d="M 1096 237 C 1127 237, 1127 237, 1159 237" fill="none" stroke="#8a3ffc" stroke-width="3" filter="url(#shadow)" />

    <!-- Tool 3 Output (1320, 620) -> Agent 3 Tools In (1159, 280) -->
    <path d="M 1320 620 C 1320 500, 1110 500, 1110 280 L 1159 280" fill="none" stroke="#ea580c" stroke-width="2.5" stroke-dasharray="6 4" filter="url(#shadow)" />

    <!-- Agent 3 Out (1491, 237) -> Chat Output In (1554, 332) -->
    <path d="M 1491 237 C 1522 237, 1522 332, 1554 332" fill="none" stroke="#059669" stroke-width="3" filter="url(#shadow)" />
  </svg>

  <!-- 1. Chat Input Node -->
  <div class="node" style="left: 45px; top: 180px; width: 240px; height: 350px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-input">&#x1F4AC;</div>
        <div class="node-title">Chat Input</div>
      </div>
      <div class="node-badge">Input</div>
    </div>
    <div class="node-body">
      <div class="field-group">
        <div class="field-label">User Query Message</div>
        <div class="field-textarea" style="height: 110px; font-family: sans-serif;">"Find machine learning textbooks for CS301 syllabus and check if 'Artificial Intelligence: A Modern Approach' is available to reserve."</div>
      </div>
      <div class="field-group">
        <div class="field-label">Student ID</div>
        <div class="field-input">stu_cs_2026_09</div>
      </div>
      <div class="port-row" style="margin-top: 10px; background: #f0f9ff; border-color: #bae6fd;">
        <span class="port-label-text" style="color: #0284c7;">Chat Message Output</span>
        <div class="port-dot-right port-dot-blue"></div>
      </div>
    </div>
  </div>

  <!-- 2. Agent 1: Catalog Knowledge Agent -->
  <div class="node" style="left: 380px; top: 110px; width: 310px; height: 470px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-agent">&#x1F916;</div>
        <div class="node-title">Catalog Knowledge Agent</div>
      </div>
      <div class="node-badge ibm">watsonx.ai</div>
    </div>
    <div class="node-body">
      <div class="port-row">
        <div class="port-dot-left port-dot-blue"></div>
        <span class="port-label-text">User Query Input</span>
        <span class="port-label-text" style="color: #8a3ffc;">Catalog Context</span>
        <div class="port-dot-right"></div>
      </div>
      <div class="port-row" style="background: #fff7ed; border-color: #ffedd5;">
        <div class="port-dot-left port-dot-tool"></div>
        <span class="port-label-text" style="color: #ea580c;">Tools: RAG Vector Retriever</span>
      </div>
      <div class="field-group">
        <div class="field-label">Foundation Model Provider</div>
        <div class="field-input" style="color: #0043ce; font-weight: 600;">IBM watsonx.ai</div>
      </div>
      <div class="field-group">
        <div class="field-label">Model ID</div>
        <div class="field-input">ibm/granite-4-h-small</div>
      </div>
      <div class="field-group">
        <div class="field-label">Agent Instructions</div>
        <div class="field-textarea" style="height: 75px;">Understand student query intent, extract academic subjects/keywords, query the catalog vector index, and retrieve relevant book holdings.</div>
      </div>
      <div class="field-group">
        <div class="field-label">Parameters</div>
        <div class="field-input">Temperature: 0.7 | Max: 512 tokens</div>
      </div>
    </div>
  </div>

  <!-- Tool 1: Catalog RAG Retriever -->
  <div class="node" style="left: 380px; top: 620px; width: 310px; height: 260px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-tool">&#x1F50D;</div>
        <div class="node-title">Catalog RAG Search Tool</div>
      </div>
      <div class="node-badge">Vector DB</div>
    </div>
    <div class="node-body">
      <div class="port-row" style="background: #fff7ed; border-color: #ffedd5;">
        <span class="port-label-text" style="color: #ea580c;">Tool Output &bull; Vector Embeddings</span>
      </div>
      <div class="field-group">
        <div class="field-label">Vector Store</div>
        <div class="field-input">FAISS Library Catalog Index</div>
      </div>
      <div class="field-group">
        <div class="field-label">Embedding Model</div>
        <div class="field-input">ibm/slate-30m-english-rtrvr</div>
      </div>
      <div class="field-group">
        <div class="field-label">Top K Retrieval Count</div>
        <div class="field-input">k = 5 matched titles</div>
      </div>
    </div>
  </div>

  <!-- 3. Agent 2: Syllabus & Recommendation Agent -->
  <div class="node" style="left: 775px; top: 110px; width: 310px; height: 470px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-agent">&#x1F4DA;</div>
        <div class="node-title">Syllabus & Recs Agent</div>
      </div>
      <div class="node-badge ibm">watsonx.ai</div>
    </div>
    <div class="node-body">
      <div class="port-row">
        <div class="port-dot-left"></div>
        <span class="port-label-text">Catalog Context</span>
        <span class="port-label-text" style="color: #8a3ffc;">Matched Recs</span>
        <div class="port-dot-right"></div>
      </div>
      <div class="port-row" style="background: #fff7ed; border-color: #ffedd5;">
        <div class="port-dot-left port-dot-tool"></div>
        <span class="port-label-text" style="color: #ea580c;">Tools: Syllabus Parser Tool</span>
      </div>
      <div class="field-group">
        <div class="field-label">Foundation Model Provider</div>
        <div class="field-input" style="color: #0043ce; font-weight: 600;">IBM watsonx.ai</div>
      </div>
      <div class="field-group">
        <div class="field-label">Model ID</div>
        <div class="field-input">ibm/granite-4-h-small</div>
      </div>
      <div class="field-group">
        <div class="field-label">Agent Instructions</div>
        <div class="field-textarea" style="height: 75px;">Match syllabus reading lists to catalog entries. Score course alignment, recommend core textbooks, and suggest complementary study materials.</div>
      </div>
      <div class="field-group">
        <div class="field-label">Student Context</div>
        <div class="field-input">Major: Computer Science | Sem: 6</div>
      </div>
    </div>
  </div>

  <!-- Tool 2: Syllabus Extractor -->
  <div class="node" style="left: 775px; top: 620px; width: 310px; height: 260px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-tool">&#x1F4C4;</div>
        <div class="node-title">Syllabus Parser Tool</div>
      </div>
      <div class="node-badge">Document AI</div>
    </div>
    <div class="node-body">
      <div class="port-row" style="background: #fff7ed; border-color: #ffedd5;">
        <span class="port-label-text" style="color: #ea580c;">Tool Output &bull; Extracted Book List</span>
      </div>
      <div class="field-group">
        <div class="field-label">Document Ingestion</div>
        <div class="field-input">PDF / Syllabus Text Parser</div>
      </div>
      <div class="field-group">
        <div class="field-label">NER Extraction</div>
        <div class="field-input">Titles, Authors, Editions, ISBN</div>
      </div>
      <div class="field-group">
        <div class="field-label">Parsing Status</div>
        <div class="field-input" style="color: #059669; font-weight: 600;">Ready (Regex + Granite NER)</div>
      </div>
    </div>
  </div>

  <!-- 4. Agent 3: Circulation & Reservation Agent -->
  <div class="node" style="left: 1170px; top: 110px; width: 310px; height: 470px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-agent">&#x1F516;</div>
        <div class="node-title">Circulation & Hold Agent</div>
      </div>
      <div class="node-badge ibm">watsonx.ai</div>
    </div>
    <div class="node-body">
      <div class="port-row">
        <div class="port-dot-left"></div>
        <span class="port-label-text">Selected Book</span>
        <span class="port-label-text" style="color: #059669;">Confirmed Action</span>
        <div class="port-dot-right port-dot-green"></div>
      </div>
      <div class="port-row" style="background: #fff7ed; border-color: #ffedd5;">
        <div class="port-dot-left port-dot-tool"></div>
        <span class="port-label-text" style="color: #ea580c;">Tools: Circulation API Engine</span>
      </div>
      <div class="field-group">
        <div class="field-label">Foundation Model Provider</div>
        <div class="field-input" style="color: #0043ce; font-weight: 600;">IBM watsonx.ai</div>
      </div>
      <div class="field-group">
        <div class="field-label">Model ID</div>
        <div class="field-input">ibm/granite-4-h-small</div>
      </div>
      <div class="field-group">
        <div class="field-label">Agent Instructions</div>
        <div class="field-textarea" style="height: 75px;">Check book copy count in real time. If copies available, issue 14-day hold with due date. If zero copies, queue student into priority waitlist.</div>
      </div>
      <div class="field-group">
        <div class="field-label">Circulation Policy</div>
        <div class="field-input">14-Day Lending Period | Max 3 Holds</div>
      </div>
    </div>
  </div>

  <!-- Tool 3: Library Database API -->
  <div class="node" style="left: 1170px; top: 620px; width: 310px; height: 260px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-tool">&#x1F4BE;</div>
        <div class="node-title">Circulation Engine Tool</div>
      </div>
      <div class="node-badge">REST API</div>
    </div>
    <div class="node-body">
      <div class="port-row" style="background: #fff7ed; border-color: #ffedd5;">
        <span class="port-label-text" style="color: #ea580c;">Tool Output &bull; Hold Status / Queue</span>
      </div>
      <div class="field-group">
        <div class="field-label">Database Model</div>
        <div class="field-input">LowDB Persistent JSON Store</div>
      </div>
      <div class="field-group">
        <div class="field-label">API Endpoints</div>
        <div class="field-input">/api/reservations (POST/GET)</div>
      </div>
      <div class="field-group">
        <div class="field-label">Queue Algorithm</div>
        <div class="field-input" style="color: #0284c7; font-weight: 600;">FIFO Priority Waitlist Management</div>
      </div>
    </div>
  </div>

  <!-- 5. Chat Output Node -->
  <div class="node" style="left: 1565px; top: 180px; width: 310px; height: 350px;">
    <div class="node-header">
      <div class="node-title-group">
        <div class="node-icon icon-output">&#x2705;</div>
        <div class="node-title">Chat Output</div>
      </div>
      <div class="node-badge">Output</div>
    </div>
    <div class="node-body">
      <div class="port-row" style="background: #f0fdf4; border-color: #bbf7d0;">
        <div class="port-dot-left port-dot-green"></div>
        <span class="port-label-text" style="color: #059669;">Agent Stream Input</span>
      </div>
      <div class="field-group">
        <div class="field-label">Final Formatted Response</div>
        <div class="field-textarea" style="height: 140px; font-family: sans-serif; font-size: 11px; line-height: 1.5; background: #f0fdf4; border-color: #bbf7d0; color: #14532d;">
          <strong>Book Matched &amp; Reserved!</strong><br>
          &bull; <strong>Title:</strong> Artificial Intelligence: A Modern Approach (4th Ed)<br>
          &bull; <strong>Status:</strong> Reserved (Copy 2 of 4)<br>
          &bull; <strong>Return Due Date:</strong> 14 Days from today<br>
          &bull; <strong>Syllabus Match:</strong> 98% for CS301 (Units 1-4)<br>
          &bull; <strong>Recommendation:</strong> Deep Learning by Goodfellow
        </div>
      </div>
      <div class="field-group">
        <div class="field-label">Target Frontend UI</div>
        <div class="field-input">Streamlit Chat / React Web App</div>
      </div>
    </div>
  </div>

  <!-- Bottom Brand Watermark -->
  <div class="watermark">
    <div style="width: 34px; height: 34px; background: #0f62fe; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: white; font-weight: 900; font-size: 18px; letter-spacing: -1px;">IBM</div>
    <div>
      <div class="watermark-text">IBM Granite Foundation Models &times; Langflow Orchestration</div>
      <div class="watermark-sub">IBM University Engagement Project Submission &bull; Library AI Multi-Agent Workflow</div>
    </div>
  </div>

</body>
</html>
"""

html_path = r"d:\LibraryAI\langflow_diagram.html"
with open(html_path, "w", encoding="utf-8") as f:
    f.write(html_content)

print("Updated HTML written")
