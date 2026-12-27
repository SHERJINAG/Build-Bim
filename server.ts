import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ELEVATION_ANALYSIS_JSON_SCHEMA,
  normalizeElevationAnalysis,
} from './src/bim/elevationToHouse';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PROJECTS_FILE)) {
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
}

function readProjects(): unknown[] {
  ensureDataDir();
  try {
    const raw = fs.readFileSync(PROJECTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeProjects(projects: unknown[]) {
  ensureDataDir();
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2), 'utf-8');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'BuildBIM AI Server' });
  });

  // Project persistence API
  app.get('/api/projects', (_req, res) => {
    res.json({ projects: readProjects() });
  });

  app.post('/api/projects', (req, res) => {
    const project = req.body?.project;
    if (!project || typeof project.id !== 'string') {
      res.status(400).json({ error: 'Invalid project payload' });
      return;
    }
    const existing = readProjects() as Array<{ id: string }>;
    const idx = existing.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      existing[idx] = project;
    } else {
      existing.unshift(project);
    }
    writeProjects(existing.slice(0, 30));
    res.json({ ok: true, id: project.id });
  });

  app.delete('/api/projects/:id', (req, res) => {
    const id = req.params.id;
    const existing = readProjects() as Array<{ id: string }>;
    const filtered = existing.filter((p) => p.id !== id);
    writeProjects(filtered);
    res.json({ ok: true });
  });

  // Gemini AI BIM Architect Endpoint
  app.post('/api/ai/bim', async (req, res) => {
    const prompt = String(req.body?.prompt ?? '').trim();
    const currentSummary = req.body?.currentSummary ?? {};

    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to enable AI BIM generation.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User instruction: "${prompt}"

Current active BIM project context:
${JSON.stringify(currentSummary, null, 2)}

Interpret the user instruction as a senior BIM architect and civil engineer.
- If the user asks to create or redesign a building (e.g. "Create a modern Tamil Nadu-style G+1 house on a 40 x 60 feet plot..."), set action="regenerate_project" and populate updatedSpec accurately (convert feet to meters? No, return plotWidthFt and plotLengthFt in feet if specified in feet, or meters converted to feet).
- If the user asks to add specific furniture, rooms, equipment, pipes, AC units, lights, or canopies to the current building without wiping the layout, set action="modify_elements" and populate elementsToAdd.
- If the user asks an engineering or quantity question, set action="answer_only" and explain clearly.
- Never fabricate structural safety certification or claim code compliance approval; include a concise engineering validation note reminding the user to have structural designs certified by a licensed engineer per IS 456 / NBC.`,
        config: {
          systemInstruction:
            'You are BuildBIM AI, an expert BIM Architect, Structural & MEP Engineer. Return structured JSON adhering strictly to the responseSchema. Keep summary concise and practical (2-4 sentences).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              action: {
                type: Type.STRING,
                description: 'One of: regenerate_project, modify_elements, answer_only',
              },
              summary: {
                type: Type.STRING,
                description: 'Clear summary of proposed BIM changes or engineering answer.',
              },
              updatedSpec: {
                type: Type.OBJECT,
                properties: {
                  projectName: { type: Type.STRING },
                  location: { type: Type.STRING },
                  buildingType: { type: Type.STRING },
                  plotWidthFt: { type: Type.NUMBER },
                  plotLengthFt: { type: Type.NUMBER },
                  floorsCount: { type: Type.INTEGER },
                  floorHeightM: { type: Type.NUMBER },
                  concreteGrade: { type: Type.STRING },
                  steelGrade: { type: Type.STRING },
                  wallMaterial: { type: Type.STRING },
                  foundationType: { type: Type.STRING },
                  roofStyle: { type: Type.STRING },
                  bedrooms: { type: Type.INTEGER },
                  bathrooms: { type: Type.INTEGER },
                  includeParking: { type: Type.BOOLEAN },
                  includeBalcony: { type: Type.BOOLEAN },
                  includeTerrace: { type: Type.BOOLEAN },
                  includeInteriors: { type: Type.BOOLEAN },
                  includePlumbing: { type: Type.BOOLEAN },
                  includeElectrical: { type: Type.BOOLEAN },
                  includeHvac: { type: Type.BOOLEAN },
                  includeExterior: { type: Type.BOOLEAN },
                },
              },
              elementsToAdd: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    discipline: { type: Type.STRING },
                    category: { type: Type.STRING },
                    floorLevel: { type: Type.INTEGER },
                    x: { type: Type.NUMBER },
                    z: { type: Type.NUMBER },
                    width: { type: Type.NUMBER },
                    height: { type: Type.NUMBER },
                    depth: { type: Type.NUMBER },
                    material: { type: Type.STRING },
                    color: { type: Type.STRING },
                  },
                },
              },
              engineeringNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['action', 'summary'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json({ proposal: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reach Gemini API';
      res.status(502).json({ error: message });
    }
  });

  // Elevation Image -> Complete 3D House Reconstruction via Gemini Interactions API
  app.post('/api/ai/elevation-to-house', async (req, res) => {
    const rawImage = String(req.body?.imageBase64 ?? '').trim();
    const rawMime = String(req.body?.mimeType ?? 'image/jpeg').trim().toLowerCase();
    const userNotes = String(req.body?.notes ?? '').trim();

    if (!rawImage) {
      res.status(400).json({ error: 'Please upload an elevation image first.' });
      return;
    }

    const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!allowedMimes.has(rawMime)) {
      res.status(400).json({ error: 'Unsupported image format. Please upload PNG, JPEG, or WEBP.' });
      return;
    }

    const cleanBase64 = rawImage.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    if (!cleanBase64 || cleanBase64.length < 32) {
      res.status(400).json({ error: 'Uploaded image data is empty or invalid.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to analyze elevation images.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You are BuildBIM AI, a Senior Residential Architect & BIM Structural Engineer. Carefully examine the uploaded building front/perspective elevation image and extract accurate structural, architectural, color hex palette, roof geometry, facade style, floor count, balcony, parking, ceiling, and plot parameters as strict JSON matching the provided schema.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: `Analyze this uploaded building elevation image and output parameters to reconstruct it into a complete 3D BIM house model with 2D floor plans, structural columns/beams/slabs, false ceiling design, exterior paint palette, sit-out, rear external bathroom & utility bay, EB meter board, electric water motor, plumbing/electrical/HVAC, quantities, and BOQ.${
              userNotes ? ` Client preferences/notes: ${userNotes}` : ''
            }`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ELEVATION_ANALYSIS_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
      });

      const rawText = (interaction.output_text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      const analysis = normalizeElevationAnalysis(parsed);
      res.json({ analysis });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze elevation image.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BuildBIM AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BuildBIM AI server:', err);
  process.exit(1);
});
