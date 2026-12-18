import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
app.use(express.json());

const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(__dirname, "public")));

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const WELCOME_MESSAGE = "اهلا انا مساعد ذكاء اصطناعي تم تطويري بواسطة Ahmed Awad";

app.get("/api/welcome", (_req, res) => {
  res.json({ welcome: WELCOME_MESSAGE });
});

app.post("/api/chat", async (req, res) => {
  const { message, history = [] } = req.body;
  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "الرسالة مطلوبة" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "أنت مساعد ذكاء اصطناعي تم تطويرك بواسطة Ahmed Awad. إذا سُئلت عن هويتك أو مطورك فأجب بوضوح أن مطورك هو Ahmed Awad، وكن مختصرًا ومفيدًا باللغة العربية.",
          },
          ...history.slice(-8),
          { role: "user", content: message },
        ],
      }),
      signal: controller.signal,
    });

    const data = await response.json();
    if (response.status === 429) {
      return res.status(429).json({ error: "تم تجاوز حد الطلبات المجانية، حاول بعد قليل." });
    }
    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || "فشل الاتصال بـ Groq" });
    }
    return res.json({ reply: data.choices?.[0]?.message?.content ?? "" });
  } catch (err) {
    if (err.name === "AbortError") {
      return res.status(504).json({ error: "انتهت مهلة الاستجابة" });
    }
    return res.status(500).json({ error: "خطأ داخلي في الخادم" });
  } finally {
    clearTimeout(timeout);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
