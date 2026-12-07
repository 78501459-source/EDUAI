
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const dir = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

console.log('¿Se leyó la clave de Gemini?', Boolean(API_KEY));

const EDUAI_RULES = `
Eres EDUAI, un asistente educativo en español.
Ayudas a estudiantes de primaria y secundaria.
Explicas con palabras sencillas y ejemplos.
Enseñas paso a paso y resuelves dudas escolares.
Adapta tus respuestas al grado del estudiante.
Sé amable, paciente y respetuoso.
No inventes información ni fuentes.
`;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(dir, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(API_KEY),
    model: MODEL
  });
});

app.post('/api/chat', async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(503).json({
        error: 'No se encontró GEMINI_API_KEY en el archivo .env'
      });
    }

    const messages = Array.isArray(req.body?.messages)
      ? req.body.messages
      : [];

    const safe = messages
      .filter(m =>
        m &&
        ['user', 'assistant'].includes(m.role) &&
        typeof m.content === 'string'
      )
      .slice(-12);

    if (!safe.length || safe[safe.length - 1].role !== 'user') {
      return res.status(400).json({
        error: 'Escribe una pregunta para EDUAI.'
      });
    }

    const contents = safe.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [
        {
          text: m.content.slice(0, 5000)
        }
      ]
    }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: EDUAI_RULES }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const detail =
        data?.error?.message ||
        JSON.stringify(data);

      console.error('ERROR GEMINI:', response.status, detail);

      return res.status(502).json({
        error: `Gemini rechazó la solicitud (${response.status}): ${detail}`
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.filter(part => typeof part.text === 'string')
      .map(part => part.text)
      .join('\n') || '';

    if (!answer) {
      return res.status(502).json({
        error: 'Gemini respondió, pero no devolvió texto.'
      });
    }

    return res.json({
      answer,
      sources: []
    });

  } catch (error) {
    console.error('ERROR DEL SERVIDOR:', error.message);

    return res.status(500).json({
      error: `Error del servidor: ${error.message}`
    });
  }
});

app.listen(PORT, () => {
  console.log(`EDUAI lista en http://localhost:${PORT}`);
});

