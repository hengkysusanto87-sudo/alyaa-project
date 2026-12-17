
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "API Key belum dipasang." });
    }

    const { turns, alyaVoice, friendVoice } = req.body || {};

    const voices = [
      "Kore", "Puck", "Charon", "Fenrir",
      "Aoede", "Leda", "Orus", "Zephyr"
    ];

    if (!Array.isArray(turns) || turns.length < 2 || turns.length > 20) {
      return res.status(400).json({ error: "Dialog harus 2–20 baris." });
    }

    if (turns.some(t =>
      !["ALYA", "TEMAN"].includes(t.speaker) ||
      typeof t.text !== "string" ||
      !t.text.trim()
    )) {
      return res.status(400).json({ error: "Format dialog tidak valid." });
    }

    const inputContent = turns.map(t => ({
      type: "text",
      text: t.text.trim(),
      annotations: [{
        type: "speech_metadata",
        speaker: t.speaker,
        style: t.speaker === "ALYA"
          ? "Cheerful, cute, expressive Indonesian female voice"
          : "Friendly, natural Indonesian conversational voice"
      }]
    }));

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          model: "gemini-3.8-flash-tts",
          input: [{
            type: "user_input",
            content: inputContent
          }],
          response_format: { type: "audio" },
          generation_config: {
            speech_config: {
              speakers: [
                {
                  speaker: "ALYA",
                  voice: voices.includes(alyaVoice) ? alyaVoice : "Kore"
                },
                {
                  speaker: "TEMAN",
                  voice: voices.includes(friendVoice) ? friendVoice : "Puck"
                }
              ]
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

    const audio = (result.steps || [])
      .filter(step => step.type === "model_output")
      .flatMap(step => step.content || [])
      .find(item => item.type === "audio" && item.data);

    if (!audio) {
      throw new Error("Audio tidak ditemukan dalam respons Gemini.");
    }

    return res.status(200).json({
      audio: audio.data,
      mimeType: "audio/wav"
    });

  } catch (error) {
    return res.status(500).json({
      error: error.message || "Terjadi kesalahan."
    });
  }
}
