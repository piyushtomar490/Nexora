'use strict';

function seedDatabase(db) {
  const existingRoles = db.prepare('SELECT COUNT(*) AS cnt FROM roles').get().cnt;
  if (existingRoles > 0) return { seeded: false };

  const now = new Date().toISOString();

  const insertRole = db.prepare(`
    INSERT INTO roles (
      id, title, domain, domain_label, yoy_growth, salary_p25, salary_median, salary_p75,
      demand_index, skill_halflife, automation_exposure, opportunity_score, open_postings_demo,
      stack_json, keywords, trajectory_note, hiring_drivers_json, sparkline_json,
      provenance, is_featured, updated_at
    ) VALUES (
      @id, @title, @domain, @domain_label, @yoy_growth, @salary_p25, @salary_median, @salary_p75,
      @demand_index, @skill_halflife, @automation_exposure, @opportunity_score, @open_postings_demo,
      @stack_json, @keywords, @trajectory_note, @hiring_drivers_json, @sparkline_json,
      'DEMO', @is_featured, @updated_at
    )
  `);

  const roles = [
    {
      id: 'ai-systems',
      title: 'AI Systems Engineer',
      domain: 'AI',
      domain_label: 'AI & ML',
      yoy_growth: 28.4,
      salary_p25: 178000,
      salary_median: 212000,
      salary_p75: 265000,
      demand_index: 96,
      skill_halflife: 4.2,
      automation_exposure: 18,
      opportunity_score: 95,
      open_postings_demo: 18420,
      stack_json: JSON.stringify(['Python', 'PyTorch', 'CUDA', 'Inference']),
      keywords: 'ai systems engineer python pytorch cuda llm inference serving quantization',
      trajectory_note: 'High demand in low-latency serving, quantization, and deterministic evaluation harnesses.',
      hiring_drivers_json: JSON.stringify([
        'Production inference cost reduction (token throughput & KV-cache tuning)',
        'Deterministic regression and safety evaluation harnesses before rollout',
        'Multi-GPU cluster scheduling and hybrid cloud/on-prem deployment'
      ]),
      sparkline_json: JSON.stringify([68, 72, 76, 81, 86, 90, 93, 96]),
      is_featured: 1
    },
    {
      id: 'platform-infra',
      title: 'Platform Infrastructure Engineer',
      domain: 'Infra',
      domain_label: 'Cloud & Infra',
      yoy_growth: 15.2,
      salary_p25: 158000,
      salary_median: 188000,
      salary_p75: 228000,
      demand_index: 89,
      skill_halflife: 5.1,
      automation_exposure: 22,
      opportunity_score: 88,
      open_postings_demo: 22150,
      stack_json: JSON.stringify(['Go', 'Kubernetes', 'Terraform', 'eBPF']),
      keywords: 'platform infrastructure engineer go kubernetes terraform ebpf devops sre cloud',
      trajectory_note: 'Focused on GPU cluster scheduling, FinOps automation, and internal developer platforms.',
      hiring_drivers_json: JSON.stringify([
        'GPU-aware Kubernetes orchestration and multi-tenant isolation',
        'FinOps telemetry automating cloud compute & inference unit economics',
        'Golden-path internal developer platforms (IDPs) cutting deploy friction'
      ]),
      sparkline_json: JSON.stringify([71, 73, 76, 79, 81, 84, 87, 89]),
      is_featured: 1
    },
    {
      id: 'cloud-sec',
      title: 'Cloud Security Architect',
      domain: 'Security',
      domain_label: 'Security',
      yoy_growth: 18.6,
      salary_p25: 164000,
      salary_median: 194500,
      salary_p75: 242000,
      demand_index: 87,
      skill_halflife: 5.4,
      automation_exposure: 16,
      opportunity_score: 91,
      open_postings_demo: 14800,
      stack_json: JSON.stringify(['Zero-Trust', 'IAM', 'Rust', 'Guardrails']),
      keywords: 'cloud security architect zero trust iam rust guardrails appsec supply chain',
      trajectory_note: 'Supply-chain attestation, runtime isolation, and AI model boundary verification.',
      hiring_drivers_json: JSON.stringify([
        'Zero-trust workload identity and SBOM supply-chain signing',
        'Sandboxed execution boundaries for autonomous agents and untrusted tools',
        'Continuous compliance automation for enterprise AI deployments'
      ]),
      sparkline_json: JSON.stringify([65, 69, 73, 76, 79, 82, 85, 87]),
      is_featured: 1
    },
    {
      id: 'full-stack',
      title: 'Senior Full-Stack Engineer',
      domain: 'Full-Stack',
      domain_label: 'Full-Stack',
      yoy_growth: 7.4,
      salary_p25: 142000,
      salary_median: 168000,
      salary_p75: 204000,
      demand_index: 84,
      skill_halflife: 3.9,
      automation_exposure: 38,
      opportunity_score: 79,
      open_postings_demo: 34900,
      stack_json: JSON.stringify(['TypeScript', 'React', 'PostgreSQL']),
      keywords: 'senior full stack engineer typescript react postgresql nodejs web frontend backend',
      trajectory_note: 'Evolving into AI product engineering with streaming UIs and structured tool orchestration.',
      hiring_drivers_json: JSON.stringify([
        'Low-latency streaming interfaces rendering structured tool calls',
        'End-to-end TypeScript stacks lowering cross-team coordination cost',
        'Product engineers owning eval feedback loops and telemetry'
      ]),
      sparkline_json: JSON.stringify([76, 77, 78, 79, 81, 82, 83, 84]),
      is_featured: 1
    },
    {
      id: 'dist-sys',
      title: 'Distributed Systems Engineer',
      domain: 'Infra',
      domain_label: 'Cloud & Infra',
      yoy_growth: 13.1,
      salary_p25: 174000,
      salary_median: 204000,
      salary_p75: 256000,
      demand_index: 83,
      skill_halflife: 5.8,
      automation_exposure: 14,
      opportunity_score: 90,
      open_postings_demo: 9760,
      stack_json: JSON.stringify(['Rust', 'C++', 'Consensus', 'Storage']),
      keywords: 'distributed systems engineer rust cpp consensus storage database vector',
      trajectory_note: 'Longest skill half-life (5.8 yrs) across vector engines, streaming logs, and databases.',
      hiring_drivers_json: JSON.stringify([
        'Hybrid vector + relational storage engines at multi-terabyte scale',
        'Memory-safe Rust rewrites of high-throughput ingestion pipelines',
        'Multi-region consensus and fault-tolerant replication architectures'
      ]),
      sparkline_json: JSON.stringify([69, 71, 73, 75, 77, 79, 81, 83]),
      is_featured: 1
    },
    {
      id: 'mlops-eval',
      title: 'MLOps & Evaluation Engineer',
      domain: 'AI',
      domain_label: 'AI & ML',
      yoy_growth: 21.9,
      salary_p25: 152000,
      salary_median: 182000,
      salary_p75: 224000,
      demand_index: 88,
      skill_halflife: 4.6,
      automation_exposure: 20,
      opportunity_score: 92,
      open_postings_demo: 12340,
      stack_json: JSON.stringify(['Python', 'Ray', 'Telemetry', 'Evals']),
      keywords: 'mlops evaluation engineer python ray telemetry evals observability rag',
      trajectory_note: 'Bridges model experimentation and production reliability with automated regression suites.',
      hiring_drivers_json: JSON.stringify([
        'CI/CD golden dataset pipelines catching prompt and model regressions',
        'Distributed Ray jobs for fine-tuning and batch embedding pipelines',
        'Live drift, latency, and hallucination observability dashboards'
      ]),
      sparkline_json: JSON.stringify([59, 64, 68, 73, 77, 81, 85, 88]),
      is_featured: 1
    },
    {
      id: 'ai-product',
      title: 'AI Product Engineer',
      domain: 'Full-Stack',
      domain_label: 'Full-Stack',
      yoy_growth: 24.5,
      salary_p25: 162000,
      salary_median: 192000,
      salary_p75: 238000,
      demand_index: 90,
      skill_halflife: 4.0,
      automation_exposure: 24,
      opportunity_score: 93,
      open_postings_demo: 11200,
      stack_json: JSON.stringify(['TypeScript', 'Python', 'Streaming', 'Evals']),
      keywords: 'ai product engineer typescript python streaming rag agents fullstack',
      trajectory_note: 'Turns foundation model capabilities into reliable, measurable end-user workflows.',
      hiring_drivers_json: JSON.stringify([
        'Tool-calling UX patterns and human-in-the-loop approval flows',
        'Rapid eval-driven prototyping paired with strict latency budgets',
        'High leverage at Seed–Series B teams shipping AI-native software'
      ]),
      sparkline_json: JSON.stringify([56, 62, 67, 72, 77, 82, 86, 90]),
      is_featured: 0
    },
    {
      id: 'data-platform',
      title: 'Data Platform Engineer',
      domain: 'Infra',
      domain_label: 'Cloud & Infra',
      yoy_growth: 11.8,
      salary_p25: 148000,
      salary_median: 176000,
      salary_p75: 215000,
      demand_index: 81,
      skill_halflife: 4.9,
      automation_exposure: 29,
      opportunity_score: 82,
      open_postings_demo: 16450,
      stack_json: JSON.stringify(['SQL', 'Python', 'Iceberg', 'Kafka']),
      keywords: 'data platform engineer sql python iceberg kafka lakehouse spark dbt',
      trajectory_note: 'Consolidating streaming ETL and lakehouse tables to feed clean retrieval pipelines.',
      hiring_drivers_json: JSON.stringify([
        'Open table formats (Apache Iceberg / Delta) avoiding vendor lock-in',
        'Real-time event streams powering feature stores and RAG indexes',
        'Automated data quality contracts and lineage observability'
      ]),
      sparkline_json: JSON.stringify([69, 71, 72, 74, 76, 78, 80, 81]),
      is_featured: 0
    },
    {
      id: 'security-ai',
      title: 'AI Red-Team & Safety Engineer',
      domain: 'Security',
      domain_label: 'Security',
      yoy_growth: 26.2,
      salary_p25: 170000,
      salary_median: 206000,
      salary_p75: 258000,
      demand_index: 85,
      skill_halflife: 4.8,
      automation_exposure: 12,
      opportunity_score: 90,
      open_postings_demo: 5420,
      stack_json: JSON.stringify(['Python', 'Adversarial', 'IAM', 'Sandboxing']),
      keywords: 'ai red team safety security engineer adversarial prompt injection sandboxing',
      trajectory_note: 'Adversarial probing, prompt-injection defense, and automated policy verification.',
      hiring_drivers_json: JSON.stringify([
        'Enterprise mandates for pre-release adversarial evaluation reports',
        'Defense against indirect prompt injection in connected agent workflows',
        'Regulatory readiness for EU AI Act and sector-specific audit trails'
      ]),
      sparkline_json: JSON.stringify([50, 56, 62, 67, 72, 77, 81, 85]),
      is_featured: 0
    },
    {
      id: 'frontend-arch',
      title: 'Staff Frontend Architect',
      domain: 'Full-Stack',
      domain_label: 'Full-Stack',
      yoy_growth: 6.1,
      salary_p25: 156000,
      salary_median: 184000,
      salary_p75: 222000,
      demand_index: 78,
      skill_halflife: 4.1,
      automation_exposure: 33,
      opportunity_score: 77,
      open_postings_demo: 8940,
      stack_json: JSON.stringify(['TypeScript', 'React', 'WebGPU', 'Design Systems']),
      keywords: 'staff frontend architect typescript react webgpu design systems performance',
      trajectory_note: 'Owns performance budgets, design-system velocity, and local-first browser runtimes.',
      hiring_drivers_json: JSON.stringify([
        'On-device WebGPU / WASM inference directly inside browser apps',
        'Cross-platform accessible design systems supporting rapid shipping',
        'Core Web Vitals and 60fps interaction craft as product differentiators'
      ]),
      sparkline_json: JSON.stringify([72, 73, 74, 74, 75, 76, 77, 78]),
      is_featured: 0
    }
  ];

  for (const r of roles) {
    insertRole.run({ ...r, updated_at: now });
  }

  const insertSkill = db.prepare(`
    INSERT INTO skills (
      id, name, category, direction, yoy_change, demand_index, adoption_pct,
      retention_pct, halflife_years, comp_premium_pct, posting_share_pct,
      summary, ticker_label, provenance, updated_at
    ) VALUES (
      @id, @name, @category, @direction, @yoy_change, @demand_index, @adoption_pct,
      @retention_pct, @halflife_years, @comp_premium_pct, @posting_share_pct,
      @summary, @ticker_label, 'DEMO', @updated_at
    )
  `);

  const skills = [
    {
      id: 'llm-evals',
      name: 'LLM Evaluation Harnesses',
      category: 'AI & ML',
      direction: 'rising',
      yoy_change: 41.2,
      demand_index: 94,
      adoption_pct: 41,
      retention_pct: 86,
      halflife_years: 4.4,
      comp_premium_pct: 18,
      posting_share_pct: 41,
      summary: 'Deterministic regression suites, golden datasets, and automated latency/cost guardrails.',
      ticker_label: 'LLM Evaluation'
    },
    {
      id: 'rust-async',
      name: 'Rust Async & eBPF',
      category: 'Systems',
      direction: 'rising',
      yoy_change: 26.0,
      demand_index: 88,
      adoption_pct: 29,
      retention_pct: 91,
      halflife_years: 5.8,
      comp_premium_pct: 19,
      posting_share_pct: 22,
      summary: 'Memory-safe concurrency and kernel-level observability powering zero-trust runtimes.',
      ticker_label: 'Rust Concurrency'
    },
    {
      id: 'python-pytorch',
      name: 'Python & PyTorch',
      category: 'AI & ML',
      direction: 'rising',
      yoy_change: 28.4,
      demand_index: 95,
      adoption_pct: 78,
      retention_pct: 93,
      halflife_years: 4.8,
      comp_premium_pct: 21,
      posting_share_pct: 64,
      summary: 'Dominant ecosystem for inference serving, fine-tuning, and production ML engineering.',
      ticker_label: 'Python & PyTorch'
    },
    {
      id: 'k8s-ebpf',
      name: 'Kubernetes & eBPF',
      category: 'Cloud & Infra',
      direction: 'rising',
      yoy_change: 17.8,
      demand_index: 89,
      adoption_pct: 72,
      retention_pct: 89,
      halflife_years: 5.1,
      comp_premium_pct: 15,
      posting_share_pct: 52,
      summary: 'Standard orchestration control plane extended with kernel-level networking and security.',
      ticker_label: 'Kubernetes & eBPF'
    },
    {
      id: 'ray-dist',
      name: 'Ray & Distributed Training',
      category: 'AI & ML',
      direction: 'rising',
      yoy_change: 22.0,
      demand_index: 82,
      adoption_pct: 24,
      retention_pct: 83,
      halflife_years: 4.5,
      comp_premium_pct: 17,
      posting_share_pct: 19,
      summary: 'Distributed Python compute layer scaling multi-node training and batch inference.',
      ticker_label: 'Ray Distributed'
    },
    {
      id: 'cloud-sec-skill',
      name: 'Zero-Trust Cloud Security',
      category: 'Security',
      direction: 'rising',
      yoy_change: 18.6,
      demand_index: 87,
      adoption_pct: 61,
      retention_pct: 92,
      halflife_years: 5.4,
      comp_premium_pct: 16,
      posting_share_pct: 38,
      summary: 'Short-lived workload identity, IAM least-privilege, and runtime sandbox attestation.',
      ticker_label: 'Cloud Security'
    },
    {
      id: 'ts-react',
      name: 'TypeScript & React',
      category: 'Full-Stack',
      direction: 'stable',
      yoy_change: 8.9,
      demand_index: 90,
      adoption_pct: 84,
      retention_pct: 92,
      halflife_years: 4.0,
      comp_premium_pct: 9,
      posting_share_pct: 58,
      summary: 'Enduring anchor of product engineering, shifting toward streaming tool-call interfaces.',
      ticker_label: 'TypeScript & React'
    },
    {
      id: 'dist-consensus',
      name: 'Distributed Consensus & Storage',
      category: 'Systems',
      direction: 'rising',
      yoy_change: 13.1,
      demand_index: 83,
      adoption_pct: 31,
      retention_pct: 95,
      halflife_years: 5.8,
      comp_premium_pct: 24,
      posting_share_pct: 16,
      summary: 'Foundational Raft/Paxos, MVCC, and storage engine mechanics that outlast framework churn.',
      ticker_label: 'Consensus & Storage'
    },
    {
      id: 'thin-wrappers',
      name: 'Thin Prompt Wrappers',
      category: 'AI & ML',
      direction: 'cooling',
      yoy_change: -18.0,
      demand_index: 34,
      adoption_pct: 18,
      retention_pct: 41,
      halflife_years: 1.4,
      comp_premium_pct: -6,
      posting_share_pct: 7,
      summary: 'Commoditized single-prompt UI glue replaced by integrated eval-driven workflows.',
      ticker_label: null
    },
    {
      id: 'manual-ops',
      name: 'Manual Config Ops',
      category: 'Cloud & Infra',
      direction: 'cooling',
      yoy_change: -14.0,
      demand_index: 29,
      adoption_pct: 21,
      retention_pct: 48,
      halflife_years: 1.9,
      comp_premium_pct: -8,
      posting_share_pct: 9,
      summary: 'Ticket-driven manual provisioning displaced by GitOps and declarative Terraform modules.',
      ticker_label: null
    },
    {
      id: 'legacy-j2ee',
      name: 'Legacy Monolith J2EE',
      category: 'Systems',
      direction: 'cooling',
      yoy_change: -9.0,
      demand_index: 41,
      adoption_pct: 26,
      retention_pct: 64,
      halflife_years: 2.3,
      comp_premium_pct: -4,
      posting_share_pct: 11,
      summary: 'Maintenance-only enterprise footprints steadily migrating to cloud-native services.',
      ticker_label: null
    }
  ];

  for (const s of skills) {
    insertSkill.run({ ...s, updated_at: now });
  }

  const insertCombo = db.prepare(`
    INSERT INTO skill_combos (
      id, title, skills_json, comp_premium_pct, halflife_years, retention_pct,
      summary, is_primary_contrast, provenance
    ) VALUES (
      @id, @title, @skills_json, @comp_premium_pct, @halflife_years, @retention_pct,
      @summary, @is_primary_contrast, 'DEMO'
    )
  `);

  const combos = [
    {
      id: 'python-dist',
      title: 'Python + Distributed Systems',
      skills_json: JSON.stringify(['Python', 'Rust/Go', 'Ray', 'Consensus']),
      comp_premium_pct: 24,
      halflife_years: 5.8,
      retention_pct: 93,
      summary: 'The highest-leverage skill combination in the 2026 index, commanding a +24% median compensation premium across AI infrastructure teams.',
      is_primary_contrast: 1
    },
    {
      id: 'ts-go-retention',
      title: 'Stack Adoption vs. Retention',
      skills_json: JSON.stringify(['TypeScript', 'React', 'Go', 'Kubernetes']),
      comp_premium_pct: 15,
      halflife_years: 4.8,
      retention_pct: 92,
      summary: 'TypeScript + React (92% retention) and Go + Kubernetes (89% retention) anchor production teams while experimental wrappers churn.',
      is_primary_contrast: 2
    },
    {
      id: 'rust-ebpf-sec',
      title: 'Rust + eBPF + Zero-Trust IAM',
      skills_json: JSON.stringify(['Rust', 'eBPF', 'Zero-Trust', 'SBOM']),
      comp_premium_pct: 22,
      halflife_years: 5.6,
      retention_pct: 91,
      summary: 'High-moat runtime security pairing used to isolate autonomous code execution and protect GPU fleets.',
      is_primary_contrast: 0
    },
    {
      id: 'ts-evals-stream',
      title: 'TypeScript + Streaming + LLM Evals',
      skills_json: JSON.stringify(['TypeScript', 'SSE/WebSockets', 'Evals', 'PostgreSQL']),
      comp_premium_pct: 16,
      halflife_years: 4.2,
      retention_pct: 88,
      summary: 'Fastest ramp for full-stack engineers pivoting into high-velocity AI product engineering teams.',
      is_primary_contrast: 0
    }
  ];

  for (const c of combos) insertCombo.run(c);

  const insertIndustry = db.prepare(`
    INSERT INTO industries (
      id, short_label, name, tag, stack, focus, yoy_growth, demand_index,
      hiring_pattern, emerging_opportunities_json, provenance, updated_at
    ) VALUES (
      @id, @short_label, @name, @tag, @stack, @focus, @yoy_growth, @demand_index,
      @hiring_pattern, @emerging_opportunities_json, 'DEMO', @updated_at
    )
  `);

  const industries = [
    {
      id: 'it',
      short_label: 'IT',
      name: 'Information Technology',
      tag: 'IT & Cloud',
      stack: 'Python, TypeScript, Kubernetes',
      focus: 'AI Systems & Platform',
      yoy_growth: 18.4,
      demand_index: 94,
      hiring_pattern: 'Selective senior-heavy hiring pivoting budget from headcount volume toward inference efficiency and eval reliability.',
      emerging_opportunities_json: JSON.stringify(['Inference FinOps', 'Agent Evaluation Platforms', 'Local-First WebGPU Apps'])
    },
    {
      id: 'bank',
      short_label: 'Banking',
      name: 'Banking & FinTech',
      tag: 'FinTech',
      stack: 'Java, Go, Kafka, SQL',
      focus: 'Low-Latency Ledgers',
      yoy_growth: 11.2,
      demand_index: 81,
      hiring_pattern: 'Steady demand for real-time fraud pipelines, regulatory audit trails, and modernized ledger microservices.',
      emerging_opportunities_json: JSON.stringify(['Real-Time AML Graphs', 'Auditable AI Copilots', 'ISO 20022 Modernization'])
    },
    {
      id: 'health',
      short_label: 'Healthcare',
      name: 'Healthcare & BioTech',
      tag: 'BioTech',
      stack: 'Python, FHIR APIs, Cloud',
      focus: 'Clinical Telemetry',
      yoy_growth: 14.7,
      demand_index: 84,
      hiring_pattern: 'Strong growth in HIPAA-compliant ambient documentation, interoperability APIs, and imaging inference.',
      emerging_opportunities_json: JSON.stringify(['FHIR R4 Data Fabric', 'Clinical Evals & Safety', 'Edge Diagnostic Compute'])
    },
    {
      id: 'energy',
      short_label: 'Energy',
      name: 'Energy & Grid Tech',
      tag: 'Grid Tech',
      stack: 'Python, TimescaleDB, Go',
      focus: 'Load Balancing',
      yoy_growth: 16.9,
      demand_index: 86,
      hiring_pattern: 'Accelerating demand driven by AI data-center power forecasting, battery telemetry, and distributed grid orchestration.',
      emerging_opportunities_json: JSON.stringify(['Data-Center Load Scheduling', 'Time-Series Forecasting', 'DERMS Edge Control'])
    }
  ];

  for (const ind of industries) insertIndustry.run({ ...ind, updated_at: now });

  const insertTransition = db.prepare(`
    INSERT INTO transitions (
      id, from_key, from_label, to_key, to_label, gap_focus, ramp_weeks,
      overlap_pct, salary_delta, required_skills_json, roadmap_json, provenance
    ) VALUES (
      @id, @from_key, @from_label, @to_key, @to_label, @gap_focus, @ramp_weeks,
      @overlap_pct, @salary_delta, @required_skills_json, @roadmap_json, 'DEMO'
    )
  `);

  const transitions = [
    {
      id: 'fe-aip',
      from_key: 'fe',
      from_label: 'Frontend Eng',
      to_key: 'aip',
      to_label: 'AI Product Eng',
      gap_focus: 'Focus: LLM Evals & Streaming',
      ramp_weeks: '10–14 Weeks Estimated Ramp',
      overlap_pct: 74,
      salary_delta: 24000,
      required_skills_json: JSON.stringify(['Streaming Tool UIs (SSE)', 'Deterministic Eval Harnesses', 'Structured Output Schemas', 'Trace & Latency Budgets']),
      roadmap_json: JSON.stringify([
        { phase: 'Weeks 1–4', title: 'Streaming Tool UIs', detail: 'Build resilient SSE/WebSocket clients with optimistic rendering, cancellation, and structured tool-call cards.' },
        { phase: 'Weeks 5–8', title: 'Deterministic Evals & Trace Logging', detail: 'Create golden test datasets, regression assertions, and token/cost tracing integrated into CI.' },
        { phase: 'Weeks 9–12', title: 'Latency Budgets & Guardrails', detail: 'Ship caching, fallbacks, prompt-injection boundaries, and measurable user-feedback loops.' }
      ])
    },
    {
      id: 'fe-mli',
      from_key: 'fe',
      from_label: 'Frontend Eng',
      to_key: 'mli',
      to_label: 'ML Infra Eng',
      gap_focus: 'Focus: Python, CUDA & K8s',
      ramp_weeks: '20–24 Weeks Estimated Ramp',
      overlap_pct: 42,
      salary_delta: 44000,
      required_skills_json: JSON.stringify(['Python Systems & AsyncIO', 'Containers & Kubernetes', 'PyTorch Serving & Batching', 'GPU Telemetry & Profiling']),
      roadmap_json: JSON.stringify([
        { phase: 'Weeks 1–6', title: 'Systems & Linux Foundations', detail: 'Deepen Python, networking, Docker layering, and Kubernetes workload scheduling.' },
        { phase: 'Weeks 7–14', title: 'Model Serving Engines', detail: 'Deploy quantized models with vLLM/Triton, dynamic batching, and autoscaling metrics.' },
        { phase: 'Weeks 15–22', title: 'Profiling & Cost Optimization', detail: 'Master GPU memory bandwidth profiling, KV-cache sizing, and multi-node fault recovery.' }
      ])
    },
    {
      id: 'be-aip',
      from_key: 'be',
      from_label: 'Backend Eng',
      to_key: 'aip',
      to_label: 'AI Product Eng',
      gap_focus: 'Focus: Prompt Eval & Vectors',
      ramp_weeks: '8–12 Weeks Estimated Ramp',
      overlap_pct: 78,
      salary_delta: 20000,
      required_skills_json: JSON.stringify(['Hybrid Vector Retrieval', 'Structured Tool Orchestration', 'Golden Eval Datasets', 'Streaming API Design']),
      roadmap_json: JSON.stringify([
        { phase: 'Weeks 1–3', title: 'Retrieval & Context Pipelines', detail: 'Combine BM25 + dense vector search with reranking and strict citation metadata.' },
        { phase: 'Weeks 4–7', title: 'Agent Tool Loops & Evals', detail: 'Implement idempotent tool schemas, retry budgets, and automated CI eval gates.' },
        { phase: 'Weeks 8–10', title: 'End-to-End Streaming UX', detail: 'Expose low-latency streaming endpoints with structured partial updates.' }
      ])
    },
    {
      id: 'be-mli',
      from_key: 'be',
      from_label: 'Backend Eng',
      to_key: 'mli',
      to_label: 'ML Infra Eng',
      gap_focus: 'Focus: PyTorch Serving & GPUs',
      ramp_weeks: '10–14 Weeks Estimated Ramp',
      overlap_pct: 71,
      salary_delta: 36000,
      required_skills_json: JSON.stringify(['PyTorch Serving & Batching', 'GPU Cluster Scheduling', 'Quantization (INT8/FP8)', 'Inference Telemetry']),
      roadmap_json: JSON.stringify([
        { phase: 'Weeks 1–4', title: 'PyTorch Serving & Batching', detail: 'Serve transformer workloads with continuous batching and p99 latency benchmarking.' },
        { phase: 'Weeks 5–8', title: 'GPU Cluster Scheduling', detail: 'Configure Kubernetes GPU operators, spot failover, and node pool autoscaling.' },
        { phase: 'Weeks 9–12', title: 'Quantization & Telemetry', detail: 'Benchmark FP8/AWQ accuracy trade-offs and wire OpenTelemetry throughput metrics.' }
      ])
    },
    {
      id: 'cs-aip',
      from_key: 'cs',
      from_label: 'CS Student',
      to_key: 'aip',
      to_label: 'AI Product Eng',
      gap_focus: 'Focus: Production TS & Evals',
      ramp_weeks: '14–18 Weeks Estimated Ramp',
      overlap_pct: 56,
      salary_delta: 48000,
      required_skills_json: JSON.stringify(['Full-Stack TypeScript', 'Relational Databases', 'Eval Harnesses', 'Shipping Deployed Projects']),
      roadmap_json: JSON.stringify([
        { phase: 'Weeks 1–6', title: 'Production Full-Stack Core', detail: 'Ship an end-to-end TypeScript + SQL application with tests, error handling, and clean UI.' },
        { phase: 'Weeks 7–12', title: 'AI Feature Reliability', detail: 'Add structured extraction, retrieval citations, and a repeatable 50-case eval benchmark.' },
        { phase: 'Weeks 13–16', title: 'Observability & Portfolio', detail: 'Instrument latency/cost traces and document failure modes in a public engineering write-up.' }
      ])
    },
    {
      id: 'cs-mli',
      from_key: 'cs',
      from_label: 'CS Student',
      to_key: 'mli',
      to_label: 'ML Infra Eng',
      gap_focus: 'Focus: Containers & Systems',
      ramp_weeks: '18–24 Weeks Estimated Ramp',
      overlap_pct: 48,
      salary_delta: 56000,
      required_skills_json: JSON.stringify(['Linux & Networking', 'Docker & Kubernetes', 'Python & PyTorch Internals', 'Distributed Benchmarks']),
      roadmap_json: JSON.stringify([
        { phase: 'Weeks 1–6', title: 'Linux, Containers & Go/Python', detail: 'Build a containerized API service with health checks, metrics, and CI.' },
        { phase: 'Weeks 7–14', title: 'Serving & Load Testing', detail: 'Run reproducible inference benchmarks measuring tokens/sec, TTFT, and memory pressure.' },
        { phase: 'Weeks 15–22', title: 'Cluster Reliability Lab', detail: 'Deploy a multi-service K8s stack with observability, autoscaling, and failure injection.' }
      ])
    },
    {
      id: 'be-sec',
      from_key: 'be',
      from_label: 'Backend Eng',
      to_key: 'sec',
      to_label: 'Cloud Security Architect',
      gap_focus: 'Focus: Zero-Trust & IAM',
      ramp_weeks: '12–16 Weeks Estimated Ramp',
      overlap_pct: 68,
      salary_delta: 26500,
      required_skills_json: JSON.stringify(['OIDC & Workload Identity', 'Policy-as-Code (OPA)', 'SBOM & Signing', 'Runtime Isolation']),
      roadmap_json: JSON.stringify([
        { phase: 'Weeks 1–4', title: 'Identity & Least Privilege', detail: 'Eliminate static secrets using workload identity federation and scoped IAM policies.' },
        { phase: 'Weeks 5–9', title: 'Supply-Chain Attestation', detail: 'Implement signed builds, SBOM generation, and admission controls in CI/CD.' },
        { phase: 'Weeks 10–14', title: 'Runtime Defense & AI Boundaries', detail: 'Add egress controls, sandboxed execution, and adversarial threat modeling.' }
      ])
    }
  ];

  for (const t of transitions) insertTransition.run(t);

  // Seed historical quarterly series (2022 Q1 -> 2026 Q4 = 20 quarters) clearly tagged as DEMO baseline
  const insertHist = db.prepare(`
    INSERT INTO history_points (series_key, period_label, period_index, value, source, provenance, collected_at)
    VALUES (@series_key, @period_label, @period_index, @value, @source, @provenance, @collected_at)
  `);

  const baseQuarters = [
    '2022 Q1', '2022 Q2', '2022 Q3', '2022 Q4',
    '2023 Q1', '2023 Q2', '2023 Q3', '2023 Q4',
    '2024 Q1', '2024 Q2', '2024 Q3', '2024 Q4',
    '2025 Q1', '2025 Q2', '2025 Q3', '2025 Q4',
    '2026 Q1', '2026 Q2', '2026 Q3', '2026 Q4'
  ];

  const seriesData = {
    market_demand_index: {
      source: 'NEXORA Baseline Reference Index (Illustrative Demo)',
      values: [68.2, 69.5, 67.8, 66.4, 67.9, 70.1, 72.4, 74.6, 76.2, 78.5, 80.1, 82.0, 84.3, 86.1, 87.9, 89.4, 90.8, 92.1, 93.4, 94.2]
    },
    ai_systems_index: {
      source: 'NEXORA Baseline Reference Index (Illustrative Demo)',
      values: [41.0, 43.2, 46.5, 51.0, 56.4, 61.2, 65.8, 69.5, 72.8, 76.0, 79.1, 81.9, 84.2, 86.8, 88.9, 90.7, 92.4, 93.8, 95.0, 96.0]
    },
    platform_infra_index: {
      source: 'NEXORA Baseline Reference Index (Illustrative Demo)',
      values: [64.0, 65.2, 65.8, 66.9, 68.1, 69.5, 71.0, 72.4, 74.1, 75.8, 77.2, 79.0, 80.6, 82.1, 83.7, 85.0, 86.4, 87.3, 88.2, 89.0]
    },
    cloud_security_index: {
      source: 'NEXORA Baseline Reference Index (Illustrative Demo)',
      values: [58.0, 59.5, 61.2, 62.8, 64.5, 66.0, 67.9, 69.8, 71.4, 73.2, 75.0, 76.9, 78.5, 80.1, 81.6, 83.0, 84.4, 85.3, 86.2, 87.0]
    },
    fullstack_index: {
      source: 'NEXORA Baseline Reference Index (Illustrative Demo)',
      values: [78.0, 77.2, 75.8, 74.0, 73.2, 74.1, 74.9, 75.8, 76.5, 77.4, 78.2, 79.0, 79.8, 80.6, 81.2, 81.9, 82.5, 83.0, 83.5, 84.0]
    }
  };

  for (const [seriesKey, cfg] of Object.entries(seriesData)) {
    baseQuarters.forEach((label, idx) => {
      insertHist.run({
        series_key: seriesKey,
        period_label: label,
        period_index: idx,
        value: cfg.values[idx],
        source: cfg.source,
        provenance: 'DEMO',
        collected_at: now
      });
    });
  }

  const insertWave = db.prepare(`
    INSERT INTO market_waves (id, title, yoy_growth, momentum_pct, summary, category, provenance)
    VALUES (@id, @title, @yoy_growth, @momentum_pct, @summary, @category, 'DEMO')
  `);
  [
    { id: 'ai-evals', title: 'Deterministic AI Evals', yoy_growth: 41.2, momentum_pct: 91, summary: 'Regression harnesses, golden datasets, and automated latency/cost guardrails.', category: 'Reliability' },
    { id: 'edge-quant', title: 'Edge & Quantized Inference', yoy_growth: 33.8, momentum_pct: 84, summary: 'On-device runtimes, WebGPU kernels, and memory-bandwidth optimization.', category: 'Systems' },
    { id: 'runtime-ebpf', title: 'Runtime Isolation & eBPF', yoy_growth: 24.6, momentum_pct: 78, summary: 'Zero-trust sandboxes for untrusted code execution and agent tool calls.', category: 'Security' },
    { id: 'streaming-ui', title: 'Streaming Product UIs', yoy_growth: 19.5, momentum_pct: 72, summary: 'Low-latency TypeScript interfaces with structured tool-call rendering.', category: 'Product' }
  ].forEach((w) => insertWave.run(w));

  const insertVel = db.prepare(`
    INSERT INTO hiring_velocity (id, stage, yoy_growth, summary, provenance)
    VALUES (@id, @stage, @yoy_growth, @summary, 'DEMO')
  `);
  [
    { id: 'seed-b', stage: 'Seed – Series B', yoy_growth: 31.4, summary: 'High demand for generalist AI product engineers and founding infra builders.' },
    { id: 'growth', stage: 'Growth & Late Stage', yoy_growth: 22.0, summary: 'Focused on reliability, FinOps, and platform security engineering.' },
    { id: 'enterprise', stage: 'Enterprise Core', yoy_growth: 14.8, summary: 'Steady modernization of data pipelines, IAM, and internal platforms.' }
  ].forEach((v) => insertVel.run(v));

  const insertReport = db.prepare(`
    INSERT INTO reports (
      id, edition, title, subtitle, published_at, is_latest, summary,
      body_markdown, key_findings_json, sources_json, provenance
    ) VALUES (
      @id, @edition, @title, @subtitle, @published_at, @is_latest, @summary,
      @body_markdown, @key_findings_json, @sources_json, 'DEMO'
    )
  `);

  const reports = [
    {
      id: 'q4-2026-index',
      edition: 'Q4 2026 EDITION',
      title: 'Q4 2026 Global Engineering & AI Labor Index',
      subtitle: '100% public intelligence—no login, no signup, no accounts.',
      published_at: '2026-12-15',
      is_latest: 1,
      summary: 'Production AI hiring shifted decisively toward inference optimization, deterministic evaluation harnesses, and systems reliability. All metrics shown are clearly labeled illustrative demo signals alongside any live public API snapshots.',
      body_markdown: `# Q4 2026 Global Engineering & AI Labor Index\n\n## Executive Summary\nProduction AI hiring shifted decisively toward inference optimization, deterministic evaluation harnesses, and systems reliability.\n\n- **AI Systems Engineer** leads baseline median compensation at $212,000 (+28.4% YoY illustrative velocity).\n- **LLM Evaluation Harnesses** accelerated +41.2% YoY as teams replaced ad-hoc prompt checks with CI-gated golden datasets.\n- **Distributed Consensus & Storage** retains the longest durability half-life (5.8 years) across tracked stacks.\n\n## Data Provenance Notice\nBaseline index values on this report are labeled **DEMO** (illustrative demo reference data) unless explicitly enriched by live public API pulls from BLS, Remotive, Stack Exchange, or GitHub.`,
      key_findings_json: JSON.stringify([
        'AI Systems & MLOps roles outpace broader software hiring by more than 2.4x in baseline velocity.',
        'Thin prompt wrapper listings fell -18% while deterministic evaluation tooling rose +41%.',
        'Python + Distributed Systems commands the highest modeled compensation premium (+24%).'
      ]),
      sources_json: JSON.stringify([
        { name: 'U.S. Bureau of Labor Statistics (Public API v2)', url: 'https://api.bls.gov/publicAPI/v2/timeseries/data/' },
        { name: 'Remotive Remote Software Jobs API', url: 'https://remotive.com/api/remote-jobs?category=software-dev' },
        { name: 'Stack Exchange Public API (Tags)', url: 'https://api.stackexchange.com/2.3/tags' },
        { name: 'GitHub Public Search API', url: 'https://api.github.com/search/repositories' }
      ])
    },
    {
      id: 'q3-2026-security',
      edition: 'Q3 2026 EDITION',
      title: 'Cloud & Zero-Trust Security',
      subtitle: 'Runtime isolation and supply-chain attestation drove +18.6% YoY demand.',
      published_at: '2026-09-20',
      is_latest: 0,
      summary: 'Runtime isolation, eBPF sandboxing, and cryptographic supply-chain attestation lifted Cloud Security Architect demand to 87/100 in the baseline index.',
      body_markdown: `# Cloud & Zero-Trust Security (Q3 2026)\n\n## Key Takeaways\n- **Cloud Security Architect**: $194,500 median, +18.6% YoY (DEMO baseline).\n- **AI Red-Team & Safety Engineer**: +26.2% YoY with minimal automation exposure (12/100).\n- Organizations prioritized kernel-level isolation (eBPF) and signed build provenance (SBOM) for agentic workflows.`,
      key_findings_json: JSON.stringify([
        'Zero-trust workload identity replaces static secrets in 74% of modernized Kubernetes clusters (baseline).',
        'Sandboxed execution for autonomous tools is now a core architectural requirement.'
      ]),
      sources_json: JSON.stringify([
        { name: 'NEXORA Baseline Reference Series (Demo)', url: '#reports-about' },
        { name: 'Stack Exchange Public API (Security Tags)', url: 'https://api.stackexchange.com/2.3/tags' }
      ])
    },
    {
      id: 'q2-2026-comp',
      edition: 'Q2 2026 EDITION',
      title: 'AI Systems Compensation Study',
      subtitle: 'Inference and CUDA optimization roles led median pay at $212,000.',
      published_at: '2026-06-18',
      is_latest: 0,
      summary: 'Deep systems talent able to lower inference cost-per-token and stabilize GPU clusters commanded significant P75 compensation spreads ($228k–$265k baseline).',
      body_markdown: `# AI Systems Compensation Study (Q2 2026)\n\n## Baseline Benchmarks (DEMO)\n| Role | P25 | Median | P75 |\n|---|---|---|---|\n| AI Systems Engineer | $178,000 | $212,000 | $265,000 |\n| Distributed Systems Engineer | $174,000 | $204,000 | $256,000 |\n| Cloud Security Architect | $164,000 | $194,500 | $242,000 |\n| Platform Infrastructure Engineer | $158,000 | $188,000 | $228,000 |`,
      key_findings_json: JSON.stringify([
        'Low-latency serving and quantization expertise yields a +21% to +24% compensation spread.',
        'Skill half-life remains strongly correlated with foundational systems depth.'
      ]),
      sources_json: JSON.stringify([
        { name: 'NEXORA Baseline Reference Series (Demo)', url: '#reports-about' }
      ])
    },
    {
      id: 'q1-2026-grad',
      edition: 'Q1 2026 EDITION',
      title: 'Graduate & Early-Career Pulse',
      subtitle: 'Strongest entry-level traction in evaluation tooling and full-stack TypeScript.',
      published_at: '2026-03-14',
      is_latest: 0,
      summary: 'Early-career candidates differentiating themselves with measurable eval harnesses, deployed full-stack apps, and clean TypeScript + SQL fundamentals saw the highest response rates.',
      body_markdown: `# Graduate & Early-Career Pulse (Q1 2026)\n\n## Practical Signal\n1. Build deployed full-stack projects with automated tests and trace logging.\n2. Pair TypeScript/React with deterministic evals rather than thin prompt wrappers.\n3. Document failure modes and latency trade-offs publicly.`,
      key_findings_json: JSON.stringify([
        'Deployed evaluation tooling portfolios outperform tutorial clones in hiring screens.',
        'Full-stack TypeScript + SQL remains the broadest accessible entry ramp (56% overlap).'
      ]),
      sources_json: JSON.stringify([
        { name: 'NEXORA Baseline Reference Series (Demo)', url: '#reports-about' }
      ])
    }
  ];

  for (const rep of reports) insertReport.run(rep);

  db.prepare(`
    INSERT OR REPLACE INTO app_meta (key, value, updated_at)
    VALUES ('schema_version', '1.0.0', ?), ('last_refresh_status', 'never', ?), ('data_mode', 'DEMO_BASELINE', ?)
  `).run(now, now, now);

  return { seeded: true, roles: roles.length, skills: skills.length, industries: industries.length, reports: reports.length };
}

module.exports = { seedDatabase };
