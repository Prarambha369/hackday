import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MessageCircle, X, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/** Mirror the chat function's limits so a request is never rejected after it's added to history. */
const MAX_MESSAGE_CHARS = 1000;
const MAX_HISTORY = 12;
const MAX_BODY_BYTES = 60 * 1024; // server allows 64 KiB

interface Message {
  role: "user" | "assistant";
  content: string;
}

const Chatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hi! I'm the HackDay Butwal assistant. Ask me anything about the event!",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async () => {
    if (!supabase || !input.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content: input.trim() };
    const body = { messages: [...messages, userMessage].slice(-MAX_HISTORY) };
    // Check before touching state, so an oversized message stays editable and never enters history.
    if (
      userMessage.content.length > MAX_MESSAGE_CHARS ||
      new TextEncoder().encode(JSON.stringify(body)).byteLength > MAX_BODY_BYTES
    ) {
      setInputError(`Please keep your message under ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    setInputError(null);
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke("chat", { body });

      if (error) throw error;

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.response },
      ]);
    } catch (error) {
      console.error("Error:", error);
      // FunctionsHttpError carries the Response; 429 = the chat function's rate limit.
      const tooMany = (error as { context?: Response })?.context?.status === 429;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: tooMany
            ? "You're sending messages too quickly. Please wait a minute and try again, or email support@butwalhacks.com."
            : "Sorry, I encountered an error. Please try again.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Backend not configured: render nothing rather than a broken widget.
  if (!supabase) return null;

  return (
    <>
      {/* Floating Chat Button */}
      {!isOpen && (
        <Button
          aria-label="Open chat assistant"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 h-16 w-16 rounded-full shadow-[8px_8px_0px_0px_hsl(var(--foreground))] hover:shadow-[4px_4px_0px_0px_hsl(var(--foreground))] hover:translate-x-1 hover:translate-y-1 transition-all"
        >
          <MessageCircle className="h-6 w-6" />
        </Button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96 h-[min(32rem,calc(100dvh-2rem))] bg-card border-4 border-foreground shadow-[10px_10px_0px_0px_hsl(var(--foreground))] flex flex-col transform -rotate-1">
          {/* Header */}
          <div className="bg-primary p-4 border-b-4 border-foreground flex justify-between items-center">
            <h3 className="font-black text-lg text-primary-foreground">
              HackDay Butwal Assistant
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
              className="hover:bg-primary/80"
            >
              <X className="h-5 w-5 text-primary-foreground" />
            </Button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-background">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[80%] p-3 border-2 border-foreground ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground transform rotate-1"
                      : "bg-card transform -rotate-1"
                  }`}
                >
                  <p className="text-sm font-medium">{msg.content}</p>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-card p-3 border-2 border-foreground transform -rotate-1">
                  <p className="text-sm font-medium">Thinking...</p>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-4 border-t-4 border-foreground bg-card">
            <div className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (inputError) setInputError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) sendMessage();
                }}
                placeholder="Ask about the event..."
                className="flex-1 border-2 border-foreground"
                disabled={isLoading}
                aria-invalid={!!inputError}
                aria-describedby={inputError ? "chat-input-error" : undefined}
              />
              <Button
                onClick={sendMessage}
                disabled={isLoading || !input.trim()}
                className="transform rotate-1 hover:rotate-0"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            {inputError && (
              <p id="chat-input-error" role="alert" className="mt-2 text-sm font-semibold text-destructive">
                {inputError}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default Chatbot;
