import axios from "axios";

const LANGUAGE_MAP = {
  javascript: "nodejs",
  python: "python3",
  java: "java",
  cpp: "cpp17",
  c: "c",
  go: "go",
  rust: "rust",
  php: "php",
};

export const runCode = async (req, res) => {
  const { code, language } = req.body;

  if (typeof code !== "string" || !code.trim()) {
    return res.status(400).json({ success: false, message: "Code is required" });
  }

  if (!Object.hasOwn(LANGUAGE_MAP, language)) {
    return res.status(400).json({
      success: false,
      message: `Running ${language} is not supported yet`,
    });
  }

  if (!process.env.JDOODLE_CLIENT_ID || !process.env.JDOODLE_CLIENT_SECRET) {
    return res.status(503).json({
      success: false,
      message: "Code execution is not configured on this server",
    });
  }

  try {
    const { data } = await axios.post(
      "https://api.jdoodle.com/v1/execute",
      {
        clientId: process.env.JDOODLE_CLIENT_ID,
        clientSecret: process.env.JDOODLE_CLIENT_SECRET,
        script: code,
        language: LANGUAGE_MAP[language],
        versionIndex: "0",
      },
      { timeout: 20000 }
    );

    res.json({
      success: true,
      output: data.output,
      memory: data.memory,
      cpuTime: data.cpuTime,
    });
  } catch (error) {
    // The axios error holds the request, including our credentials: log only the reply.
    req.log.error(
      { status: error.response?.status, reply: error.response?.data, reason: error.message },
      "Code execution failed"
    );

    if (error.response?.status === 429) {
      return res.status(429).json({
        success: false,
        message: "Today's code execution limit is used up. Try again tomorrow.",
      });
    }

    res.status(502).json({ success: false, message: "Code execution service failed" });
  }
};
