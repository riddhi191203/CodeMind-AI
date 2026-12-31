import axios from "axios";

// JDoodle's name for each language, and the number of its newest version there.
// https://www.jdoodle.com/docs/compiler-apis/supported-languages-versions/
const RUNTIMES = {
  javascript: { language: "nodejs", versionIndex: "7" }, // Node 25.8.1
  python: { language: "python3", versionIndex: "6" }, // Python 3.14.3
  java: { language: "java", versionIndex: "6" }, // JDK 26.0.2
  cpp: { language: "cpp17", versionIndex: "3" }, // GCC 15.2.1
  c: { language: "c", versionIndex: "7" }, // GCC 15.2.1
  go: { language: "go", versionIndex: "6" }, // Go 1.26.1
  rust: { language: "rust", versionIndex: "6" }, // Rust 1.94.0
  php: { language: "php", versionIndex: "6" }, // PHP 8.5.4
};

export const runCode = async (req, res) => {
  const { code, language } = req.body;

  if (typeof code !== "string" || !code.trim()) {
    return res.status(400).json({ success: false, message: "Code is required" });
  }

  if (!Object.hasOwn(RUNTIMES, language)) {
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
        ...RUNTIMES[language],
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
