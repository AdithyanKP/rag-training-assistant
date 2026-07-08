import React from "react";
import { Bot, Languages, Send, UserRound } from "lucide-react";
import { useMemo, useRef, useState } from "react";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";

const languages = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "es", label: "Español" },
];

const starters = [
  "What is a list comprehension in Python?",
  "How did I do on my last quiz?",
  "Who is on the leaderboard?",
  "मुझे आज की टिप बताओ",
];

function parseSse(buffer, onEvent) {
  const messages = buffer.split("\n\n");
  const rest = messages.pop() || "";

  for (const message of messages) {
    const event = message.match(/^event: (.+)$/m)?.[1];
    const dataLine = message.match(/^data: (.+)$/m)?.[1];
    if (!event || !dataLine) continue;
    onEvent(event, JSON.parse(dataLine));
  }

  return rest;
}

export default function App() {
  const [language, setLanguage] = useState("en");
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: crypto.randomUUID(),
      role: "assistant",
      text: "Hi Priya, what would you like to study today?",
      sources: [],
    },
  ]);
  const sessionId = useMemo(() => crypto.randomUUID(), []);
  const inputRef = useRef(null);

  async function sendMessage(text = input) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    setInput("");
    setIsStreaming(true);

    const assistantId = crypto.randomUUID();
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", text: trimmed, sources: [] },
      { id: assistantId, role: "assistant", text: "", sources: [] },
    ]);

    try {
      const response = await fetch(`${apiUrl}/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          sessionId,
          userId: 1,
          language,
        }),
      });

      if (!response.ok || !response.body)
        throw new Error("Chat request failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let done = false;

      while (!done) {
        const result = await reader.read();
        done = result.done;
        buffer += decoder.decode(result.value || new Uint8Array(), {
          stream: !done,
        });
        buffer = parseSse(buffer, (event, data) => {
          if (event === "sources") {
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantId
                  ? { ...message, sources: data }
                  : message,
              ),
            );
          }
          if (event === "token") {
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantId
                  ? { ...message, text: `${message.text}${data}` }
                  : message,
              ),
            );
          }
        });
      }
    } catch (error) {
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantId
            ? {
                ...message,
                text: `I could not reach the API: ${error.message}`,
                sources: [],
              }
            : message,
        ),
      );
    } finally {
      setIsStreaming(false);
      inputRef.current?.focus();
    }
  }

  return (
    <main className="appShell">
      <section className="chatSurface" aria-label="Training bot chat">
        <header className="topBar">
          <div className="brand">
            <span className="brandIcon">
              <Bot size={22} />
            </span>
            <div>
              <h1>Training Bot</h1>
              <p>Priya · Backend learner</p>
            </div>
          </div>

          <label className="languagePicker">
            <Languages size={18} />
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {languages.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </header>

        <div className="starterRow">
          {starters.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => sendMessage(starter)}
              disabled={isStreaming}
            >
              {starter}
            </button>
          ))}
        </div>

        <div className="messages">
          {messages.map((message) => (
            <article key={message.id} className={`message ${message.role}`}>
              <div className="avatar" aria-hidden="true">
                {message.role === "assistant" ? (
                  <Bot size={18} />
                ) : (
                  <UserRound size={18} />
                )}
              </div>
              <div className="bubble">
                <p>{message.text || (isStreaming ? "..." : "")}</p>
                {message.sources.length > 0 && (
                  <div className="sources">
                    {message.sources.map((source) => (
                      <span key={source}>{source}</span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>

        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage();
          }}
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about the lessons or your quiz progress..."
            disabled={isStreaming}
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            aria-label="Send message"
          >
            <Send size={20} />
          </button>
        </form>
      </section>
    </main>
  );
}
