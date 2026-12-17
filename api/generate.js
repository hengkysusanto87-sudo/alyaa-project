
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "API Key belum dipasang di Vercel."
      });
    }

    const { turns, alyaVoice, friendVoice } = req.body;

    if (!Array.isArray(turns) || turns.length < 2 || turns.length > 20) {
      return res.status(400).json({
        error: "Dialog harus berisi 2 sampai 20 baris."
      });
    }

    const allowedVoices = [
      "Kore", "Puck", "Charon", "Fenrir",
      "Aoede", "Leda", "Orus", "Zephyr"
    ];

    const voice1 = allowedVoices.includes(alyaVoice)
      ? alyaVoice : "Kore";

    const voice2 = allowedVoices.includes(friendVoice)
      ? friendVoice : "Puck";

    const parts = turns.map((turn) => {
      const speaker = turn.speaker === "ALYA"
        ? "ALYA" : turn.speaker === "TEMAN"
        ? "TEMAN" : null;

      if (!speaker || typeof turn.text !== "string" || !turn.text.trim()) {
        throw new Error("Format dialog tidak valid.");
      }

      return {
        text: turn.text.trim(),
        speechMetadata: {
          speaker,
          style: speaker === "ALYA"
            ? "Cheerful, cute, expressive Indonesian female voice"
            : "Natural, friendly Indonesian conversational voice"
        }
      };
    });

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent?key=" +
      encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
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
        error: result.error?.message || "Gagal membuat audio."
      });
    }

    const audio = result.candidates?.[0]?.content?.parts
      ?.find(part => part.inlineData?.data)?.inlineData;

    if (!audio) {
      throw new Error("Audio tidak ditemukan dalam respons Gemini.");
    }

    return res.status(200).json({
      audio: audio.data,
      mimeType: audio.mimeType || "audio/wav"
    });

  } catch (error) {
    return res.status(500).json({
      error: error.message || "Terjadi kesalahan."
    });
  }
}
