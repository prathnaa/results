"use strict";

const functions = require("firebase-functions");
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: "20mb" }));

// ─── NLP Engine ──────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  "a","an","the","and","or","but","in","on","at","to","for","of","with",
  "by","from","as","is","was","are","were","be","been","being","have","has",
  "had","do","does","did","will","would","could","should","may","might","shall",
  "can","need","dare","ought","used","we","you","he","she","it","they","i",
  "me","him","her","us","them","my","your","his","its","our","their","this",
  "that","these","those","not","no","nor","so","yet","both","either","neither",
  "each","every","all","any","few","more","most","other","some","such","than",
  "too","very","just","about","above","after","before","between","into","through",
  "during","including","until","against","among","throughout","despite","towards",
  "upon","concerning","also","well","must","let","using","via","per",
  "experience","work","working","strong","excellent","good","ability","knowledge",
  "understanding","role","position","team","company","job","responsibilities",
  "requirements","preferred","required","plus","bonus","highly","passionate",
  "motivated","looking","seeking","candidate","applicant","years","year",
  "minimum","maximum","least","based","related","across","within",
]);

const TECH_SKILLS = new Set([
  "javascript","typescript","python","java","c++","c#","ruby","go","golang","rust",
  "swift","kotlin","php","scala","r","matlab","bash","shell","powershell",
  "react","reactjs","angular","vue","vuejs","nextjs","nuxtjs","svelte","ember",
  "jquery","bootstrap","tailwind","tailwindcss","sass","less","webpack","vite",
  "nodejs","node","express","fastapi","flask","django","spring","springboot",
  "laravel","rails","asp.net","graphql","rest","restful","grpc","soap",
  "postgresql","mysql","mongodb","redis","elasticsearch","cassandra","dynamodb",
  "sqlite","oracle","mssql","mariadb","neo4j","firebase","supabase",
  "aws","azure","gcp","docker","kubernetes","k8s","terraform","ansible","jenkins",
  "github","gitlab","bitbucket","git","ci/cd","devops","agile","scrum","jira",
  "linux","unix","macos","windows","nginx","apache","kafka","rabbitmq","celery",
  "tensorflow","pytorch","scikit-learn","pandas","numpy","opencv","huggingface",
  "nlp","ml","ai","deep learning","machine learning","data science","llm",
  "html","css","html5","css3","xml","json","yaml","rest","api","sdk","cli",
  "microservices","serverless","lambda","cloud","saas","paas","iaas",
  "figma","sketch","photoshop","illustrator","xd","invision","storybook",
  "jest","mocha","chai","cypress","selenium","playwright","pytest","junit",
  "redux","zustand","mobx","rxjs","apollo","prisma","drizzle","orm",
  "security","oauth","jwt","ssl","tls","encryption","cybersecurity","soc2",
  "blockchain","web3","solidity","smart contract","defi","nft",
  "ios","android","react native","flutter","expo","mobile",
  "spark","hadoop","dbt","airflow","bigquery","snowflake","databricks","etl",
  "tableau","power bi","looker","metabase","grafana","prometheus","datadog",
]);

const CERT_KEYWORDS = new Set([
  "aws certified","azure certified","gcp certified","cka","ckad","pmp","cissp",
  "ceh","comptia","ccna","ccnp","scrum master","csm","psd","psm","itil",
  "six sigma","lean","prince2","togaf","ocp","rhce","lpic","certified",
  "certification","certificate","license","licensed","credential",
]);

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9#+.\s/-]/g, " ")
    .split(/\s+/)
    .map(t => t.trim())
    .filter(t => t.length > 1);
}

function extractNgrams(tokens, n) {
  const ngrams = [];
  for (let i = 0; i <= tokens.length - n; i++) {
    ngrams.push(tokens.slice(i, i + n).join(" "));
  }
  return ngrams;
}

function categorize(term) {
  const lower = term.toLowerCase();
  for (const cert of CERT_KEYWORDS) {
    if (lower.includes(cert)) return "certifications";
  }
  if (TECH_SKILLS.has(lower)) return "skills";
  if (lower.includes("+") || lower.includes("#") || /\d/.test(lower)) return "technologies";
  return "skills";
}

function extractKeywords(text) {
  const tokens = tokenize(text);
  const found = new Map();
  const allTerms = [
    ...tokens,
    ...extractNgrams(tokens, 2),
    ...extractNgrams(tokens, 3),
  ];

  for (const term of allTerms) {
    const lower = term.toLowerCase().trim();
    if (!lower || STOPWORDS.has(lower) || lower.length < 2) continue;

    if (TECH_SKILLS.has(lower) || CERT_KEYWORDS.has(lower)) {
      if (!found.has(lower)) found.set(lower, { word: lower, category: categorize(lower) });
      continue;
    }

    let isCert = false;
    for (const cert of CERT_KEYWORDS) {
      if (lower.includes(cert)) {
        if (!found.has(lower)) found.set(lower, { word: lower, category: "certifications" });
        isCert = true;
        break;
      }
    }

    if (!isCert && allTerms.filter(t => t === lower).length >= 2 && lower.length >= 3) {
      const singleWords = lower.split(" ");
      if (singleWords.every(w => !STOPWORDS.has(w)) && !found.has(lower)) {
        found.set(lower, { word: lower, category: "tools" });
      }
    }
  }

  return Array.from(found.values());
}

function generateSuggestions(score, missing, resumeText) {
  const suggestions = [];
  const missingSkills = missing.filter(k => k.category === "skills" || k.category === "technologies");
  const missingCerts = missing.filter(k => k.category === "certifications");
  const missingTools = missing.filter(k => k.category === "tools");

  if (missingSkills.length > 0) {
    suggestions.push({
      type: "missing_skills",
      message: `Add these technical skills to your resume: ${missingSkills.slice(0, 5).map(k => k.word).join(", ")}.`,
      priority: "high",
    });
  }
  if (missingCerts.length > 0) {
    suggestions.push({
      type: "certifications",
      message: `Consider obtaining certifications mentioned in the job description: ${missingCerts.slice(0, 3).map(k => k.word).join(", ")}.`,
      priority: "medium",
    });
  }
  if (missingTools.length > 0) {
    suggestions.push({
      type: "tools",
      message: `Mention experience with tools from the job description: ${missingTools.slice(0, 4).map(k => k.word).join(", ")}.`,
      priority: "high",
    });
  }

  const actionVerbs = ["developed","built","designed","implemented","led","managed","optimized","improved","delivered","created","engineered","architected","launched","deployed"];
  if (!actionVerbs.some(v => resumeText.toLowerCase().includes(v))) {
    suggestions.push({
      type: "action_verbs",
      message: "Use strong action verbs to start each bullet point (e.g., Developed, Implemented, Optimized, Led).",
      priority: "medium",
    });
  }

  if (score < 50) {
    suggestions.push({ type: "skills_section", message: "Add or expand a dedicated Skills section that mirrors the job description's required technologies.", priority: "high" });
    suggestions.push({ type: "tailoring", message: "Tailor your resume specifically to this job description by incorporating its exact phrasing and keywords.", priority: "high" });
  } else if (score < 75) {
    suggestions.push({ type: "keywords", message: "Review each bullet point and weave in additional keywords from the job description naturally.", priority: "medium" });
  }

  if (!/\d+%|\d+ percent|\$\d+|\d+ (users|customers|teams|projects|systems)/i.test(resumeText)) {
    suggestions.push({ type: "quantify", message: "Quantify your achievements with metrics (e.g., 'Reduced load time by 40%', 'Managed team of 8 engineers').", priority: "medium" });
  }

  suggestions.push({ type: "format", message: "Ensure your resume uses a simple, ATS-friendly format: avoid tables, columns, and graphics.", priority: "low" });
  return suggestions;
}

function analyzeATS(resumeText, jobDescription) {
  const jdKeywords = extractKeywords(jobDescription);
  const resumeTokens = new Set(tokenize(resumeText).flatMap(t => [
    t,
    ...extractNgrams(tokenize(resumeText), 2).map(n => n.toLowerCase()),
    ...extractNgrams(tokenize(resumeText), 3).map(n => n.toLowerCase()),
  ]));

  const matched = [];
  const missing = [];
  for (const kw of jdKeywords) {
    const lower = kw.word.toLowerCase();
    if (resumeTokens.has(lower) || resumeText.toLowerCase().includes(lower)) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }

  const totalKeywords = jdKeywords.length;
  const matchedCount = matched.length;
  const atsScore = totalKeywords > 0 ? Math.round((matchedCount / totalKeywords) * 100 * 10) / 10 : 0;

  return {
    atsScore,
    totalKeywords,
    matchedKeywords: matchedCount,
    missingKeywords: missing,
    matchedKeywordsList: matched,
    suggestions: generateSuggestions(atsScore, missing, resumeText),
  };
}

// ─── PDF Extraction ───────────────────────────────────────────────────────────

async function extractTextFromPdf(base64) {
  const buffer = Buffer.from(base64, "base64");
  try {
    const pdfParse = require("pdf-parse");
    const data = await pdfParse(buffer);
    if (data.text && data.text.trim().length >= 30) return data.text;
  } catch (_) {}
  return "";
}

// ─── Firestore (optional persistence) ────────────────────────────────────────

let db = null;
try {
  const admin = require("firebase-admin");
  if (!admin.apps.length) admin.initializeApp();
  db = admin.firestore();
} catch (_) {}

async function saveAnalysis(data) {
  if (!db) return null;
  try {
    const ref = await db.collection("analyses").add({
      ...data,
      analysisDate: new Date(),
    });
    return ref.id;
  } catch (_) {
    return null;
  }
}

async function getStats() {
  if (!db) return { totalAnalyses: 0, averageScore: 0, highScoreCount: 0, mediumScoreCount: 0, lowScoreCount: 0, recentAnalyses: [] };
  try {
    const snap = await db.collection("analyses").orderBy("analysisDate", "desc").limit(100).get();
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const total = docs.length;
    const avg = total > 0 ? Math.round(docs.reduce((s, d) => s + d.atsScore, 0) / total * 10) / 10 : 0;
    return {
      totalAnalyses: total,
      averageScore: avg,
      highScoreCount: docs.filter(d => d.atsScore > 75).length,
      mediumScoreCount: docs.filter(d => d.atsScore >= 50 && d.atsScore <= 75).length,
      lowScoreCount: docs.filter(d => d.atsScore < 50).length,
      recentAnalyses: docs.slice(0, 5).map(d => ({
        id: d.id,
        resumeName: d.resumeName,
        atsScore: d.atsScore,
        totalKeywords: d.totalKeywords,
        matchedKeywords: d.matchedKeywords,
        analysisDate: d.analysisDate.toDate ? d.analysisDate.toDate().toISOString() : new Date().toISOString(),
      })),
    };
  } catch (_) {
    return { totalAnalyses: 0, averageScore: 0, highScoreCount: 0, mediumScoreCount: 0, lowScoreCount: 0, recentAnalyses: [] };
  }
}

// ─── Routes ───────────────────────────────────────────────────────────────────

app.get("/api/healthz", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/analyze", async (req, res) => {
  const { resumeBase64, jobDescription, resumeName, isPlainText } = req.body;

  if (!resumeBase64 || !jobDescription || !resumeName) {
    return res.status(400).json({ error: "Missing required fields: resumeBase64, jobDescription, resumeName" });
  }

  let resumeText = "";

  if (isPlainText) {
    try {
      resumeText = Buffer.from(resumeBase64, "base64").toString("utf-8");
    } catch (_) {
      resumeText = resumeBase64;
    }
  } else {
    resumeText = await extractTextFromPdf(resumeBase64);
  }

  if (!resumeText || resumeText.trim().length < 30) {
    return res.status(400).json({
      error: "Could not extract text from this PDF. Try the 'Paste Text' tab and paste your resume content directly.",
    });
  }

  const analysis = analyzeATS(resumeText, jobDescription);
  const savedId = await saveAnalysis({ resumeName, resumeText, jobDescription, ...analysis });

  res.json({
    id: savedId,
    resumeName,
    atsScore: analysis.atsScore,
    totalKeywords: analysis.totalKeywords,
    matchedKeywords: analysis.matchedKeywords,
    missingKeywords: analysis.missingKeywords,
    matchedKeywordsList: analysis.matchedKeywordsList,
    suggestions: analysis.suggestions,
    analysisDate: new Date().toISOString(),
    resumeText,
  });
});

app.get("/api/analyses/stats", async (req, res) => {
  const stats = await getStats();
  res.json(stats);
});

app.get("/api/analyses", async (req, res) => {
  if (!db) return res.json([]);
  try {
    const snap = await db.collection("analyses").orderBy("analysisDate", "desc").limit(50).get();
    const docs = snap.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        resumeName: data.resumeName,
        atsScore: data.atsScore,
        totalKeywords: data.totalKeywords,
        matchedKeywords: data.matchedKeywords,
        analysisDate: data.analysisDate.toDate ? data.analysisDate.toDate().toISOString() : new Date().toISOString(),
      };
    });
    res.json(docs);
  } catch (_) {
    res.json([]);
  }
});

app.get("/api/analyses/:id", async (req, res) => {
  if (!db) return res.status(404).json({ error: "Not found" });
  try {
    const doc = await db.collection("analyses").doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: "Not found" });
    const data = doc.data();
    res.json({
      id: doc.id,
      resumeName: data.resumeName,
      atsScore: data.atsScore,
      totalKeywords: data.totalKeywords,
      matchedKeywords: data.matchedKeywords,
      missingKeywords: data.missingKeywords,
      matchedKeywordsList: data.matchedKeywordsList,
      suggestions: data.suggestions,
      analysisDate: data.analysisDate.toDate ? data.analysisDate.toDate().toISOString() : new Date().toISOString(),
      resumeText: data.resumeText,
    });
  } catch (_) {
    res.status(500).json({ error: "Server error" });
  }
});

exports.api = functions.https.onRequest(app);
