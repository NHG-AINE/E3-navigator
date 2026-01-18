import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageCircle, Send, X, Trash2, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface ChatMessage {
  id: string;
  sessionId: string;
  role: string;
  content: string;
  createdAt: string;
}

function generateSessionId(): string {
  const stored = localStorage.getItem("chatbot_session_id");
  if (stored) return stored;
  const newId = `chat_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  localStorage.setItem("chatbot_session_id", newId);
  return newId;
}

export function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const sessionId = useRef(generateSessionId());

  const { data: status } = useQuery<{ enabled: boolean }>({
    queryKey: ["/api/chatbot/status"],
    refetchInterval: 30000,
  });

  const { data: history = [], isLoading: isLoadingHistory } = useQuery<ChatMessage[]>({
    queryKey: ["/api/chatbot/history", sessionId.current],
    enabled: isOpen && status?.enabled,
  });

  const clearHistoryMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/chatbot/history/${sessionId.current}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chatbot/history", sessionId.current] });
    },
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, streamingContent]);

  const sendMessage = async () => {
    if (!message.trim() || isStreaming) return;

    const userMessage = message.trim();
    setMessage("");
    setIsStreaming(true);
    setStreamingContent("");

    try {
      const response = await fetch("/api/chatbot/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sessionId.current, message: userMessage }),
      });

      if (!response.ok) {
        throw new Error("Failed to send message");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader available");

      const decoder = new TextDecoder();
      let content = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        
        // Keep the last incomplete line in buffer
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                content += data.content;
                setStreamingContent(content);
              }
              if (data.done) {
                queryClient.invalidateQueries({ queryKey: ["/api/chatbot/history", sessionId.current] });
              }
            } catch {
              // ignore parse errors for malformed JSON
            }
          }
        }
      }
      
      // Process any remaining buffer
      if (buffer.startsWith("data: ")) {
        try {
          const data = JSON.parse(buffer.slice(6));
          if (data.content) {
            content += data.content;
            setStreamingContent(content);
          }
        } catch {
          // ignore
        }
      }
      
      // Always invalidate history at stream end
      queryClient.invalidateQueries({ queryKey: ["/api/chatbot/history", sessionId.current] });
    } catch (error) {
      console.error("Chat error:", error);
      // Still invalidate history on error to show any partial messages
      queryClient.invalidateQueries({ queryKey: ["/api/chatbot/history", sessionId.current] });
    } finally {
      setIsStreaming(false);
      setStreamingContent("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!status?.enabled) {
    return null;
  }

  return (
    <>
      {!isOpen && (
        <Button
          size="lg"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-4 right-4 rounded-full h-14 w-14 shadow-lg z-50"
          data-testid="button-open-chatbot"
        >
          <MessageCircle className="h-6 w-6" />
        </Button>
      )}

      {isOpen && (
        <Card className="fixed bottom-4 right-4 w-[360px] h-[500px] shadow-xl z-50 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2 py-3 px-4 border-b shrink-0">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <MessageCircle className="h-5 w-5" />
              E3 Conference Assistant
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => clearHistoryMutation.mutate()}
                disabled={clearHistoryMutation.isPending || history.length === 0}
                data-testid="button-clear-chat"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setIsOpen(false)}
                data-testid="button-close-chatbot"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
            <ScrollArea className="flex-1 p-4" ref={scrollRef}>
              {isLoadingHistory ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : history.length === 0 && !streamingContent ? (
                <div className="text-center text-muted-foreground py-8 text-sm">
                  <p>Ask me anything about the E3 Conference!</p>
                  <p className="mt-2 text-xs">Try: "What sessions are on Day 1?" or "Tell me about the AI sessions"</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {history.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        }`}
                        data-testid={`chat-message-${msg.role}`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  {streamingContent && (
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-lg px-3 py-2 text-sm bg-muted">
                        {streamingContent}
                        <span className="inline-block w-1 h-4 ml-1 bg-foreground animate-pulse" />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>

            <div className="p-3 border-t shrink-0">
              <div className="flex gap-2">
                <Input
                  placeholder="Ask about the conference..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isStreaming}
                  data-testid="input-chat-message"
                />
                <Button
                  size="icon"
                  onClick={sendMessage}
                  disabled={!message.trim() || isStreaming}
                  data-testid="button-send-message"
                >
                  {isStreaming ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}
