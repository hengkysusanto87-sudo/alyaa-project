
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "API Key belum dipasang di Vercel."
      });
    }

    const { turns, alyaVoice, friendVoice } = req.body || {};

    const voices = [
      "Kore", "Puck", "Charon", "Fenrir",
      "Aoede", "Leda", "Orus", "Zephyr"
    ];

    if (!Array.isArray(turns) || turns.length < 2 || turns.length > 20) {
      return res.status(400).json({
        error: "Dialog harus berisi 2 sampai 20 baris."
      });
    }

    if (turns.some(t =>
      !["ALYA", "TEMAN"].includes(t.speaker) ||
      typeof t.text !== "string" ||
      !t.text.trim()
    )) {
      return res.status(400).json({
        error: "Format dialog tidak valid."
      });
    }

    const voice1 = voices.includes(alyaVoice) ? alyaVoice : "Kore";
    const voice2 = voices.includes(friendVoice) ? friendVoice : "Puck";

    const parts = turns.map(t => ({
      text: t.text.trim(),
      speechMetadata: {
        speaker: t.speaker,
        style: t.speaker === "ALYA"
          ? "Cheerful, cute, expressive Indonesian female voice"
          : "Natural, friendly Indonesian conversational voice"
      }
    }));

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts
          }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: "ALYA",
                    voiceConfig: { voice: voice1 }
                  },
                  {
                    speaker: "TEMAN",
                    voiceConfig: { voice: voice2 }
                  }
                ]
              }
            }
          }
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: result.error?.message || "Gemini gagal membuat audio."
      });
    }

    const audioPart = result.candidates?.[0]?.content?.parts
      ?.find(p => p.inlineData?.data);

    if (!audioPart) {
      throw new Error("Gemini tidak mengembalikan audio.");
    }

    return res.status(200).json({
      audio: audioPart.inlineData.data,
      mimeType: audioPart.inlineData.mimeType || "audio/wav"
    });

  } catch (error) {
    return res.status(500).json({
      error: error.message || "Terjadi kesalahan."
    });
  }
}
