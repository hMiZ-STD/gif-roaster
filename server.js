'use strict';

const express = require('express');
const path    = require('path');
require('dotenv').config();

const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ── Giphy search proxy ─────────────────────────────────────────────────────
app.get('/api/search', async (req, res) => {
  try {
    const { q, limit = 18 } = req.query;
    if (!q) return res.status(400).json({ error: 'Query required' });

    const url =
      `https://api.giphy.com/v1/gifs/search` +
      `?api_key=${process.env.GIPHY_API_KEY}` +
      `&q=${encodeURIComponent(q)}&limit=${limit}&rating=g`;

    const r    = await fetch(url);
    const data = await r.json();
    res.json(data);
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── GIF proxy — avoids canvas CORS taint ──────────────────────────────────
app.get('/api/gif-proxy', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'URL required' });

    const r   = await fetch(url);
    const buf = await r.arrayBuffer();
    res.set('Content-Type', r.headers.get('content-type') || 'image/gif');
    res.set('Access-Control-Allow-Origin', '*');
    res.send(Buffer.from(buf));
  } catch (err) {
    console.error('Proxy error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Roast — streams Gemini response via SSE ────────────────────────────────
app.post('/api/roast', async (req, res) => {
  const { frames, spiciness } = req.body;
  if (!frames?.length) return res.status(400).json({ error: 'No frames provided' });

  const PROMPTS = {
    mild: `You are a friendly, witty comedian. Examine these GIF frames and craft a playful, warm, light-hearted 2-sentence roast. Keep it fun — not mean.`,

    savage: `You are the most ruthless roast comedian alive. Examine these GIF frames and OBLITERATE what's happening in 2-3 sentences. Be savage, merciless, and devastatingly funny. Absolutely zero filter.`,

    team_principal: `You are Guenther Steiner — the explosive, beloved F1 Team Principal known for his dramatic Italian temper. Examine these GIF frames and react in full character: furious disbelief, dramatic F1 analogies like "this is worse than a Haas in Monaco!", his distinctive word choice, and pitch-black humor. 2-3 sentences, fully in character. DO NOT break character.`,
  };

  const basePrompt = PROMPTS[spiciness] || PROMPTS.savage;
  const fullPrompt =
    basePrompt +
    `\n\nIMPORTANT: On a brand-new final line, write EXACTLY: HARSHNESS:XX ` +
    `where XX is a number 1-100 indicating how harsh/savage your roast was. Nothing after it.`;

  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.flushHeaders();

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const parts = [
      fullPrompt,
      ...frames.map(f => ({
        inlineData: {
          data:     f.includes(',') ? f.split(',')[1] : f,
          mimeType: 'image/jpeg',
        },
      })),
    ];

    const result = await model.generateContentStream(parts);

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`);
    }
  } catch (err) {
    console.error('Gemini error:', err);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
  }

  res.write('data: [DONE]\n\n');
  res.end();
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`\n🏎️  GIF Roaster is LIVE → http://localhost:${PORT}\n`)
);
