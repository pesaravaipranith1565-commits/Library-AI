import os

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
    background-image: 
      linear-gradient(to right, rgba(203, 213, 225, 0.4) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(203, 213, 225, 0.4) 1px, transparent 1px);
    background-size: 32px 32px;
    overflow: hidden;
    position: relative;
    color: #0f172a;
    padding: 28px 40px;
  }

  /* Header Section */
  .arch-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #e2e8f0;
    padding-bottom: 14px;
    margin-bottom: 20px;
    position: relative;
    z-index: 10;
  }
  .title-group {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .ibm-badge {
    background: #0f62fe;
    color: white;
    font-weight: 900;
    font-size: 20px;
    padding: 6px 14px;
    border-radius: 6px;
    letter-spacing: -0.5px;
    box-shadow: 0 2px 6px rgba(15, 98, 254, 0.25);
  }
  .title-text h1 {
    font-size: 22px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.5px;
  }
  .title-text p {
    font-size: 13px;
    color: #64748b;
    font-weight: 500;
    margin-top: 2px;
  }
  .legend-bar {
    display: flex;
    gap: 20px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    padding: 8px 16px;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  }
  .legend-item {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
  }
  .legend-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }

  /* Main Grid Layout */
  .grid-container {
    display: grid;
    grid-template-columns: 290px 420px 640px 450px;
    gap: 26px;
    height: 890px;
    position: relative;
    z-index: 10;
  }

  /* Column Zones / Layers */
  .layer-col {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .zone-card {
    background: #ffffff;
    border: 1.5px solid #cbd5e1;
    border-radius: 14px;
    padding: 16px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.04);
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .zone-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 8px;
  }
  .zone-title {
    font-size: 13px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .zone-tag {
    font-size: 10px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 4px;
  }

  /* Component Boxes */
  .comp-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    position: relative;
  }
  .comp-box.highlight {
    background: #ffffff;
    border-width: 1.5px;
  }
  .comp-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .comp-name {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .comp-sub {
    font-size: 11px;
    color: #64748b;
    line-height: 1.4;
  }
  .comp-tech-badge {
    font-size: 10px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 4px;
    align-self: flex-start;
  }

  /* Styling Themes per Domain */
  .theme-blue { border-color: #bfdbfe; }
  .theme-blue .zone-title { color: #0284c7; }
  .theme-blue .zone-tag { background: #e0f2fe; color: #0369a1; }
  .theme-blue .comp-box.highlight { border-color: #38bdf8; box-shadow: 0 2px 8px rgba(2, 132, 199, 0.08); }
  .badge-blue { background: #e0f2fe; color: #0284c7; }

  .theme-amber { border-color: #fed7aa; }
  .theme-amber .zone-title { color: #ea580c; }
  .theme-amber .zone-tag { background: #ffedd5; color: #c2410c; }
  .theme-amber .comp-box.highlight { border-color: #fb923c; box-shadow: 0 2px 8px rgba(234, 88, 12, 0.08); }
  .badge-amber { background: #ffedd5; color: #ea580c; }

  .theme-purple { border-color: #ddd6fe; background: linear-gradient(180deg, #ffffff 0%, #faf5ff 100%); }
  .theme-purple .zone-title { color: #7c3aed; }
  .theme-purple .zone-tag { background: #ede9fe; color: #6d28d9; }
  .theme-purple .comp-box.highlight { border-color: #a78bfa; box-shadow: 0 2px 10px rgba(138, 63, 252, 0.1); }
  .badge-purple { background: #ede9fe; color: #7c3aed; }

  .theme-green { border-color: #bbf7d0; }
  .theme-green .zone-title { color: #059669; }
  .theme-green .zone-tag { background: #dcfce7; color: #15803d; }
  .theme-green .comp-box.highlight { border-color: #4ade80; box-shadow: 0 2px 8px rgba(5, 150, 105, 0.08); }
  .badge-green { background: #dcfce7; color: #059669; }

  /* Sub-Agents Grid inside Purple Card */
  .sub-agents-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .agent-mini-box {
    background: #ffffff;
    border: 1px solid #c4b5fd;
    border-radius: 8px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-shadow: 0 2px 4px rgba(138, 63, 252, 0.06);
  }
  .agent-mini-title {
    font-size: 12px;
    font-weight: 700;
    color: #4c1d95;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .agent-mini-desc {
    font-size: 10.5px;
    color: #64748b;
    line-height: 1.35;
  }

  /* Cloud Boundary Outline */
  .cloud-boundary {
    border: 2px dashed #0f62fe;
    border-radius: 16px;
    padding: 14px;
    background: rgba(237, 245, 255, 0.35);
    display: flex;
    flex-direction: column;
    gap: 12px;
    position: relative;
  }
  .cloud-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .cloud-tag {
    background: #0f62fe;
    color: white;
    font-size: 11px;
    font-weight: 800;
    padding: 3px 10px;
    border-radius: 6px;
    letter-spacing: 0.4px;
  }

  /* SVG Flow Connectors (Overlay) */
  svg.arch-svg {
    position: absolute;
    top: 0;
    left: 0;
    width: 1920px;
    height: 1080px;
    pointer-events: none;
    z-index: 25;
  }

  /* Inter-tier Gutter Indicators */
  .connector-tag {
    position: absolute;
    font-size: 9.5px;
    font-weight: 700;
    padding: 2px 5px;
    border-radius: 3px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    color: #475569;
    box-shadow: 0 1px 3px rgba(0,0,0,0.06);
    z-index: 30;
    transform: translate(-50%, -50%);
  }

  /* Footer Specs */
  .arch-footer {
    position: absolute;
    bottom: 12px;
    left: 40px;
    right: 40px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11.5px;
    color: #64748b;
    font-weight: 500;
    border-top: 1px solid #e2e8f0;
    padding-top: 8px;
    z-index: 20;
  }
</style>
</head>
<body>

  <!-- Header -->
  <div class="arch-header">
    <div class="title-group">
      <div class="ibm-badge">IBM</div>
      <div class="title-text">
        <h1>Library AI Agent &bull; End-to-End System Architecture Blueprint</h1>
        <p>Agentic AI Multi-Agent Pipeline with IBM Granite Foundation Models &amp; IBM watsonx.ai</p>
      </div>
    </div>
    <div class="legend-bar">
      <div class="legend-item"><div class="legend-dot" style="background: #0284c7;"></div> Client &amp; Presentation</div>
      <div class="legend-item"><div class="legend-dot" style="background: #ea580c;"></div> Langflow Orchestrator</div>
      <div class="legend-item"><div class="legend-dot" style="background: #8a3ffc;"></div> IBM watsonx.ai &amp; Granite</div>
      <div class="legend-item"><div class="legend-dot" style="background: #059669;"></div> RAG &amp; Persistence Data</div>
    </div>
  </div>

  <!-- SVG Connectors between columns -->
  <svg class="arch-svg">
    <defs>
      <marker id="arr-blue" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 8 5 L 0 9 z" fill="#0284c7" />
      </marker>
      <marker id="arr-amber" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 8 5 L 0 9 z" fill="#ea580c" />
      </marker>
      <marker id="arr-purple" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 8 5 L 0 9 z" fill="#8a3ffc" />
      </marker>
      <marker id="arr-green" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 8 5 L 0 9 z" fill="#059669" />
      </marker>
    </defs>

    <!-- Arrow 1: Streamlit (Col 1, right 330) -> Gateway (Col 2, left 356) -->
    <path d="M 330 280 L 354 280" stroke="#0284c7" stroke-width="3" fill="none" marker-end="url(#arr-blue)" />

    <!-- Arrow 2: React SPA (Col 1, right 330) -> Gateway (Col 2, left 356) -->
    <path d="M 330 460 C 344 460, 344 320, 354 320" stroke="#0284c7" stroke-width="2.5" fill="none" marker-end="url(#arr-blue)" />

    <!-- Arrow 3: Gateway to Langflow (Inside Col 2) -->
    <!-- Arrow 4: Langflow (Col 2, right 776) -> watsonx.ai Granite (Col 3, left 802) -->
    <path d="M 776 270 L 800 270" stroke="#8a3ffc" stroke-width="3.5" fill="none" marker-end="url(#arr-purple)" />
    <path d="M 776 340 L 800 340" stroke="#ea580c" stroke-width="2.5" fill="none" marker-end="url(#arr-amber)" />

    <!-- Arrow 5: Sub-Agents (Col 3, right 1442) -> RAG Pipeline (Col 4, left 1468) -->
    <path d="M 1442 410 L 1466 410" stroke="#059669" stroke-width="3" fill="none" marker-end="url(#arr-green)" />

    <!-- Arrow 6: Circulation Agent (Col 3, right 1442) -> LowDB DB (Col 4, left 1468) -->
    <path d="M 1442 630 L 1466 630" stroke="#ea580c" stroke-width="3" fill="none" marker-end="url(#arr-amber)" />

    <!-- Feedback Arc: Database / System Output returning back to User Interface -->
    <path d="M 1468 740 C 1300 870, 500 870, 330 380" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="6 4" fill="none" marker-end="url(#arr-blue)" />
  </svg>

  <!-- Gutter Labels -->
  <div class="connector-tag" style="left: 343px; top: 265px; color: #0284c7;">HTTP / REST</div>
  <div class="connector-tag" style="left: 789px; top: 255px; color: #8a3ffc;">watsonx SDK</div>
  <div class="connector-tag" style="left: 1455px; top: 395px; color: #059669;">Vector Query</div>
  <div class="connector-tag" style="left: 1455px; top: 615px; color: #ea580c;">Holds API</div>

  <!-- 4-Column Grid Architecture Layout -->
  <div class="grid-container">

    <!-- COLUMN 1: Presentation Layer -->
    <div class="layer-col">
      <div class="zone-card theme-blue" style="height: 100%;">
        <div class="zone-header">
          <div class="zone-title">&#x1F4BB; Client &amp; Presentation</div>
          <div class="zone-tag">Layer 1</div>
        </div>

        <!-- Component: Student Persona -->
        <div class="comp-box highlight">
          <div class="comp-header">
            <div class="comp-name">&#x1F9D1;&#x200D;&#x1F393; Student &amp; Faculty</div>
            <span class="comp-tech-badge badge-blue">Actors</span>
          </div>
          <div class="comp-sub">Natural language queries, textbook search, syllabus document upload, and reservation holds.</div>
        </div>

        <!-- Component: Streamlit Web UI -->
        <div class="comp-box highlight" style="border-left: 4px solid #0284c7;">
          <div class="comp-header">
            <div class="comp-name">&#x2728; Streamlit Application</div>
            <span class="comp-tech-badge badge-blue">Port 8501</span>
          </div>
          <div class="comp-sub">Interactive dark-mode UI with IBM theme. Real-time chat streaming, live catalog browser, and student profile picker.</div>
          <div style="font-size: 10.5px; color: #0284c7; font-weight: 600; margin-top: 2px;">app.py &bull; 1_AI_Chat.py &bull; 2_Catalog.py</div>
        </div>

        <!-- Component: React Frontend -->
        <div class="comp-box">
          <div class="comp-header">
            <div class="comp-name">&#x269B;&#xFE0F; React 18 SPA</div>
            <span class="comp-tech-badge badge-blue">Port 3000</span>
          </div>
          <div class="comp-sub">IBM Carbon Design inspired interface with React Router v6, Axios API client, and real-time state management.</div>
        </div>

        <!-- Component: Interaction Channels -->
        <div class="comp-box" style="margin-top: auto; background: #f0f9ff;">
          <div class="comp-header">
            <div class="comp-name">&#x1F5E3;&#xFE0F; Modalities</div>
            <span class="comp-tech-badge badge-blue">Input Types</span>
          </div>
          <div class="comp-sub">&bull; Natural Language Text<br>&bull; Course Code Inquiries<br>&bull; Syllabus PDF Uploads</div>
        </div>

      </div>
    </div>

    <!-- COLUMN 2: API Gateway & Orchestration Layer -->
    <div class="layer-col">
      <div class="zone-card theme-amber" style="height: 100%;">
        <div class="zone-header">
          <div class="zone-title">&#x1F500; API &amp; Langflow</div>
          <div class="zone-tag">Layer 2</div>
        </div>

        <!-- Component: Express / Node Gateway -->
        <div class="comp-box highlight">
          <div class="comp-header">
            <div class="comp-name">&#x2699;&#xFE0F; Backend API Gateway</div>
            <span class="comp-tech-badge badge-amber">Node / Express</span>
          </div>
          <div class="comp-sub">RESTful routing, CORS configuration, request validation, and student session context management.</div>
          <div style="font-size: 10.5px; color: #ea580c; font-weight: 600;">/api/agent &bull; /api/books &bull; /api/reservations</div>
        </div>

        <!-- Component: Langflow Visual Canvas -->
        <div class="comp-box highlight" style="border-left: 4px solid #ea580c; background: #fffaf5;">
          <div class="comp-header">
            <div class="comp-name">&#x2935;&#xFE0F; Langflow Orchestrator</div>
            <span class="comp-tech-badge badge-amber">Workflow Engine</span>
          </div>
          <div class="comp-sub">Visual multi-agent pipeline DAG. Manages query lifecycle, conditional routing, and tool parameter binding.</div>
          <div style="font-size: 10.5px; color: #c2410c; font-weight: 600;">Sequential &amp; Conditional Multi-Agent Execution</div>
        </div>

        <!-- Component: Intent Understanding -->
        <div class="comp-box">
          <div class="comp-header">
            <div class="comp-name">&#x1F9E9; Intent Classifier</div>
            <span class="comp-tech-badge badge-amber">NLP Router</span>
          </div>
          <div class="comp-sub">Categorizes student intent into: search_book, get_recommendation, check_availability, reserve_book, join_waitlist, analyze_syllabus.</div>
        </div>

        <!-- Component: Context & History -->
        <div class="comp-box" style="margin-top: auto; background: #fff7ed;">
          <div class="comp-header">
            <div class="comp-name">&#x1F552; Session Memory</div>
            <span class="comp-tech-badge badge-amber">State Mgmt</span>
          </div>
          <div class="comp-sub">Maintains multi-turn conversational context, user intent history, and active student profile filters.</div>
        </div>

      </div>
    </div>

    <!-- COLUMN 3: IBM watsonx.ai & Granite Agentic AI -->
    <div class="layer-col">
      <div class="cloud-boundary" style="height: 100%;">
        <div class="cloud-header">
          <div style="display: flex; align-items: center; gap: 8px;">
            <div style="width: 24px; height: 24px; background: #0f62fe; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: white; font-weight: 900; font-size: 13px;">IBM</div>
            <span style="font-size: 14px; font-weight: 800; color: #0043ce; text-transform: uppercase;">IBM Cloud &bull; watsonx.ai Platform</span>
          </div>
          <div class="cloud-tag">Enterprise Foundation AI</div>
        </div>

        <!-- Main Foundation Model Box -->
        <div class="comp-box highlight theme-purple" style="border-width: 2px; border-left: 5px solid #8a3ffc; background: #ffffff;">
          <div class="comp-header">
            <div class="comp-name" style="font-size: 14px; color: #4c1d95;">
              &#x1F9E0; IBM Granite Foundation Model
            </div>
            <span class="comp-tech-badge badge-purple">ibm/granite-4-h-small</span>
          </div>
          <div class="comp-sub" style="font-size: 12px; color: #334155;">
            High-performance enterprise LLM hosted on <strong>IBM Cloud US-South (Dallas)</strong>. Powers complex multi-turn reasoning, syllabus entity extraction, and conversational synthesis via <code>@ibm-cloud/watsonx-ai</code> SDK.
          </div>
          <div style="display: flex; gap: 8px; margin-top: 4px;">
            <span style="background: #f3e8ff; color: #6b21a8; font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 4px;">Temp: 0.7</span>
            <span style="background: #f3e8ff; color: #6b21a8; font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 4px;">Max Tokens: 512 / 1024</span>
            <span style="background: #f3e8ff; color: #6b21a8; font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 4px;">Text Chat API</span>
          </div>
        </div>

        <!-- 4 Multi-Agents Section -->
        <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 4px;">
          <div style="font-size: 11px; font-weight: 800; color: #581c87; text-transform: uppercase; letter-spacing: 0.6px; display: flex; align-items: center; gap: 6px;">
            <span>&#x1F916; Specialized Collaborative Sub-Agents</span>
          </div>

          <div class="sub-agents-grid">
            <!-- Agent 1 -->
            <div class="agent-mini-box">
              <div class="agent-mini-title">&#x1F50D; Catalog Knowledge Agent</div>
              <div class="agent-mini-desc">Performs semantic vector search across library holdings, authors, topics, and shelf locations.</div>
            </div>

            <!-- Agent 2 -->
            <div class="agent-mini-box">
              <div class="agent-mini-title">&#x1F4DA; Recommendation Agent</div>
              <div class="agent-mini-desc">Matches student major, enrolled courses, and reading history to generate tailored book lists.</div>
            </div>

            <!-- Agent 3 -->
            <div class="agent-mini-box">
              <div class="agent-mini-title">&#x1F4C4; Syllabus Parser Agent</div>
              <div class="agent-mini-desc">Ingests course syllabi, extracts required vs recommended texts, and verifies library inventory.</div>
            </div>

            <!-- Agent 4 -->
            <div class="agent-mini-box">
              <div class="agent-mini-title">&#x1F516; Circulation &amp; Hold Agent</div>
              <div class="agent-mini-desc">Manages 14-day hold reservations, copy availability, and automated FIFO waitlist tracking.</div>
            </div>
          </div>
        </div>

        <!-- IBM AI Governance & Guardrails -->
        <div class="comp-box" style="margin-top: auto; background: #fdf4ff; border-color: #f0abfc;">
          <div class="comp-header">
            <div class="comp-name" style="color: #86198f;">&#x1F6E1;&#xFE0F; IBM watsonx Governance &amp; Guardrails</div>
            <span class="comp-tech-badge badge-purple">Security</span>
          </div>
          <div class="comp-sub">Enterprise token monitoring, prompt injection safeguards, zero data retention for training, and IAM role-based authorization.</div>
        </div>

      </div>
    </div>

    <!-- COLUMN 4: RAG, Vector Search & Data Persistence -->
    <div class="layer-col">
      <div class="zone-card theme-green" style="height: 100%;">
        <div class="zone-header">
          <div class="zone-title">&#x1F4BE; RAG &amp; Data Storage</div>
          <div class="zone-tag">Layer 4</div>
        </div>

        <!-- Component: RAG Pipeline -->
        <div class="comp-box highlight" style="border-left: 4px solid #059669;">
          <div class="comp-header">
            <div class="comp-name">&#x26A1; RAG Retrieval Pipeline</div>
            <span class="comp-tech-badge badge-green">FAISS / Slate</span>
          </div>
          <div class="comp-sub">Grounds Granite model responses in authoritative catalog records, eliminating book title hallucinations.</div>
          <div style="font-size: 10.5px; color: #047857; font-weight: 600;">Embedding: ibm/slate-30m-english-rtrvr</div>
        </div>

        <!-- Component: Book Catalog Database -->
        <div class="comp-box">
          <div class="comp-header">
            <div class="comp-name">&#x1F4D6; Catalog Database</div>
            <span class="comp-tech-badge badge-green">LowDB JSON</span>
          </div>
          <div class="comp-sub">15+ sample academic volumes across Computer Science, Data Science, AI, and Mathematics with real-time copy counters.</div>
        </div>

        <!-- Component: Student Profiles & History -->
        <div class="comp-box">
          <div class="comp-header">
            <div class="comp-name">&#x1F393; Student Profiles Store</div>
            <span class="comp-tech-badge badge-green">Academic Data</span>
          </div>
          <div class="comp-sub">Student records containing major, semester, completed course history, and personalized reading preferences.</div>
        </div>

        <!-- Component: Active Reservations & Waitlist -->
        <div class="comp-box highlight">
          <div class="comp-header">
            <div class="comp-name">&#x1F4CB; Circulation &amp; Queue Store</div>
            <span class="comp-tech-badge badge-green">Transactions</span>
          </div>
          <div class="comp-sub">Persisted loan records with automated 14-day return deadlines and FIFO priority waitlist positions.</div>
        </div>

        <!-- Component: File Ingestion Storage -->
        <div class="comp-box" style="margin-top: auto; background: #f0fdf4;">
          <div class="comp-header">
            <div class="comp-name">&#x1F4C1; Syllabus Ingestion Pool</div>
            <span class="comp-tech-badge badge-green">Input Store</span>
          </div>
          <div class="comp-sub">Temporary document staging for syllabus PDF/Word parsing and bibliography extraction.</div>
        </div>

      </div>
    </div>

  </div>

  <!-- Footer Specs -->
  <div class="arch-footer">
    <div><strong>IBM University Engagement Project Submission</strong> &bull; Exploring Agentic AI with IBM Granite &amp; LangFlow</div>
    <div>Architecture: 4-Tier Distributed Multi-Agent System (Streamlit / Node &rarr; Langflow &rarr; watsonx.ai &rarr; FAISS / LowDB)</div>
    <div>Model: <strong>ibm/granite-4-h-small</strong> &bull; Cloud: <strong>IBM Cloud Lite (us-south)</strong></div>
  </div>

</body>
</html>
"""

html_path = r"d:\LibraryAI\architecture_diagram.html"
with open(html_path, "w", encoding="utf-8") as f:
    f.write(html_content)

print("Updated Architecture HTML written successfully")
