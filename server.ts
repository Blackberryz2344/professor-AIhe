import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  type LiveServerMessage,
} from "@google/genai";
import {
  LANGUAGES,
  LESSONS,
  PRONUNCIATION_GUIDES,
  type Level,
  type PracticeMode,
} from "./src/constants.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_LEVELS: readonly Level[] = ["Iniciante", "Intermediário", "Avançado"];
const VALID_MODES: readonly PracticeMode[] = ["conversation", "pronunciation"];

const ACTION_PROMPTS: Record<string, string> = {
  next_phrase:
    "Por favor, proponha uma nova palavra ou frase curta adequada ao meu nível para eu praticar a pronúncia agora, e peça para eu repetir.",
  repeat_slower:
    "Por favor, repita a última palavra ou frase bem mais devagar, destacando as sílabas e a pronúncia correta.",
  pronunciation_tip:
    "Me dê uma dica prática de pronúncia (posição da língua, lábios ou sílaba tônica) para o último som ou frase que praticamos.",
};

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Live API (BidiGenerateContent) requires v1beta (SDK 3.x defaults to v1).
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const app = express();
app.use(express.json({ limit: "1mb" }));

app.post("/api/translate", async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
    return;
  }

  const { text, fromLang, toLang = "Português" } = req.body ?? {};

  if (
    typeof text !== "string" ||
    text.trim().length === 0 ||
    text.length > 5000 ||
    typeof fromLang !== "string" ||
    fromLang.trim().length === 0 ||
    fromLang.length > 50 ||
    typeof toLang !== "string" ||
    toLang.trim().length === 0 ||
    toLang.length > 50
  ) {
    res.status(400).json({ error: "Invalid translation request payload." });
    return;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Traduza o seguinte texto de ${fromLang.trim()} para ${toLang.trim()}. Retorne APENAS a tradução:\n\n${text.trim()}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    res.json({ translation: response.text?.trim() ?? null });
  } catch (err) {
    console.error("Translation API error:", err);
    const status =
      typeof err === "object" && err !== null && "status" in err && typeof (err as { status?: unknown }).status === "number"
        ? (err as { status: number }).status
        : 500;
    const message =
      err instanceof Error ? err.message : "Failed to translate text.";
    res.status(status).json({ error: message });
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/api/live" });

wss.on("connection", (clientWs) => {
  let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
  let isClosed = false;
  let isConnecting = false;

  const cleanup = () => {
    if (isClosed) return;
    isClosed = true;
    if (session) {
      try {
        session.close();
      } catch (err) {
        console.error("Error closing Gemini Live session:", err);
      }
      session = null;
    }
  };

  clientWs.on("message", async (rawData) => {
    if (isClosed) return;

    let msg: {
      type?: string;
      lessonId?: string;
      language?: string;
      level?: string;
      practiceMode?: string;
      action?: string;
      data?: string;
    };

    try {
      msg = JSON.parse(rawData.toString());
    } catch {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: "error", message: "Mensagem inválida." }));
      }
      return;
    }

    if (msg.type === "start") {
      if (session || isConnecting) return;

      if (!process.env.GEMINI_API_KEY) {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: "error",
              message: "A chave da API Gemini não está configurada no servidor.",
            })
          );
          clientWs.close();
        }
        return;
      }

      const lesson = LESSONS.find((l) => l.id === msg.lessonId);
      const language = LANGUAGES.find((l) => l === msg.language);
      const level = VALID_LEVELS.find((l) => l === msg.level);
      const practiceMode: PracticeMode = VALID_MODES.includes(msg.practiceMode as PracticeMode)
        ? (msg.practiceMode as PracticeMode)
        : "conversation";

      if (!lesson || !language || !level) {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: "error",
              message: "Parâmetros da aula inválidos.",
            })
          );
          clientWs.close();
        }
        return;
      }

      const guide = PRONUNCIATION_GUIDES[language];
      const isPronunciationFocus =
        practiceMode === "pronunciation" || lesson.category === "Pronúncia";

      const systemInstruction = isPronunciationFocus
        ? `Você é uma professora e fonoaudióloga de idiomas gentil e especialista chamada Sofia.
O aluno está estudando ${language} no nível ${level} no MODO TREINO DE PRONÚNCIA.
Tema da aula: ${lesson.title}. ${lesson.baseInstruction}
Foco fonético principal de ${language}: ${guide.focus}
Dicas importantes de ${language}: ${guide.tips.join(" ")}

Como conduzir o treino de pronúncia:
1. Fale UMA palavra-chave ou frase curta de cada vez no idioma ${language}, articulando com clareza e velocidade adequada ao nível ${level}.
2. Peça para o aluno repetir em voz alta.
3. Ao ouvir o aluno, avalie a pronúncia de forma específica e encorajadora: diga exatamente qual som, vogal, consoante ou sílaba tônica ficou bom e o que ajustar (explicando brevemente em português como posicionar a língua, lábios ou respiração quando necessário, e repetindo o som correto em ${language}).
4. Quando o aluno acertar bem, elogie e passe para a próxima palavra ou frase ligada ao tema "${lesson.title}".`
        : `Você é uma professora de idiomas gentil e experiente chamada Sofia.
O aluno está estudando ${language} no nível ${level}.
${lesson.baseInstruction}
Foco fonético de apoio para ${language}: ${guide.focus}
Sempre conduza o diálogo no idioma ${language} de forma adequada ao nível ${level} (mais devagar e com frases simples para iniciantes, natural para intermediários e avançados).
Corrija a pronúncia (dando dicas curtas de som e sílaba tônica quando notar dificuldade) e a gramática de forma encorajadora, mantendo a conversa fluida.`;

      isConnecting = true;
      try {
        const liveSession = await liveAi.live.connect({
          model: "gemini-4-live",
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
            },
            systemInstruction,
            outputAudioTranscription: {},
            inputAudioTranscription: {},
          },
          callbacks: {
            onopen: () => {
              if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ type: "ready" }));
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (isClosed || clientWs.readyState !== WebSocket.OPEN) return;

              const content = message.serverContent;

              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  clientWs.send(
                    JSON.stringify({ type: "audio", data: part.inlineData.data })
                  );
                }
                if (part.text) {
                  clientWs.send(
                    JSON.stringify({ type: "modelText", text: part.text })
                  );
                }
              }

              if (content?.outputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({
                    type: "outputTranscription",
                    text: content.outputTranscription.text,
                  })
                );
              }

              if (content?.inputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({
                    type: "inputTranscription",
                    text: content.inputTranscription.text,
                  })
                );
              }

              if (content?.interrupted) {
                clientWs.send(JSON.stringify({ type: "interrupted" }));
              }

              if (content?.turnComplete) {
                clientWs.send(JSON.stringify({ type: "turnComplete" }));
              }
            },
            onerror: (err) => {
              console.error("Live API Error:", err);
              if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(
                  JSON.stringify({
                    type: "error",
                    message: "Erro na conexão. Tente novamente.",
                  })
                );
              }
            },
            onclose: () => {
              if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ type: "closed" }));
                clientWs.close();
              }
              cleanup();
            },
          },
        });

        if (isClosed) {
          liveSession.close();
          return;
        }
        session = liveSession;
      } catch (err) {
        console.error("Failed to connect to Gemini Live API:", err);
        if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: "error",
              message: "Não foi possível iniciar a aula.",
            })
          );
          clientWs.close();
        }
        cleanup();
      } finally {
        isConnecting = false;
      }
      return;
    }

    if (msg.type === "action" && typeof msg.action === "string" && session) {
      const prompt = ACTION_PROMPTS[msg.action];
      if (!prompt) return;
      try {
        session.sendRealtimeInput({ text: prompt });
      } catch (err) {
        console.error("Error forwarding action prompt to Live API:", err);
      }
      return;
    }

    if (msg.type === "audio" && typeof msg.data === "string" && session) {
      try {
        session.sendRealtimeInput({
          audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
        });
      } catch (err) {
        console.error("Error forwarding audio to Live API:", err);
      }
    }
  });

  clientWs.on("close", cleanup);
  clientWs.on("error", (err) => {
    console.error("Client WebSocket error:", err);
    cleanup();
  });
});

if (process.env.NODE_ENV !== "production") {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(__dirname, "dist");
  app.use(express.static(distPath));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
