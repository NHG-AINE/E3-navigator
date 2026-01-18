import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MessageCircle, Send, X, Trash2, Loader2, Sparkles } from "lucide-react";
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

const BUTTON_STORAGE_KEY = "chatbot_button_position";

function getStoredPosition(): { x: number; y: number } | null {
  try {
    const stored = localStorage.getItem(BUTTON_STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return null;
}

function savePosition(x: number, y: number) {
  localStorage.setItem(BUTTON_STORAGE_KEY, JSON.stringify({ x, y }));
}

const DRAG_THRESHOLD = 5;

export function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const startPosRef = useRef({ x: 0, y: 0 });
  const buttonRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const sessionId = useRef(generateSessionId());

  const clampPosition = useCallback((pos: { x: number; y: number }, buttonWidth = 140, buttonHeight = 56) => {
    const padding = 16;
    return {
      x: Math.min(Math.max(padding, pos.x), window.innerWidth - buttonWidth - padding),
      y: Math.min(Math.max(padding, pos.y), window.innerHeight - buttonHeight - padding - 60),
    };
  }, []);

  useEffect(() => {
    const stored = getStoredPosition();
    if (stored) {
      const clamped = clampPosition(stored);
      setPosition(clamped);
    }
  }, [clampPosition]);

  useEffect(() => {
    const handleResize = () => {
      if (position && buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        const clamped = clampPosition(position, rect.width, rect.height);
        if (clamped.x !== position.x || clamped.y !== position.y) {
          setPosition(clamped);
        }
      }
    };
    
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [position, clampPosition]);

  const handleDragStart = useCallback((clientX: number, clientY: number) => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    setDragOffset({
      x: clientX - rect.left,
      y: clientY - rect.top,
    });
    startPosRef.current = { x: clientX, y: clientY };
    setIsDragging(true);
    setHasDragged(false);
  }, []);

  const handleDragMove = useCallback((clientX: number, clientY: number) => {
    if (!isDragging || !buttonRef.current) return;
    
    const dx = Math.abs(clientX - startPosRef.current.x);
    const dy = Math.abs(clientY - startPosRef.current.y);
    
    if (dx > DRAG_THRESHOLD || dy > DRAG_THRESHOLD) {
      setHasDragged(true);
    }
    
    const rect = buttonRef.current.getBoundingClientRect();
    const buttonWidth = rect.width;
    const buttonHeight = rect.height;
    const padding = 16;
    
    const newX = Math.min(
      Math.max(padding, clientX - dragOffset.x),
      window.innerWidth - buttonWidth - padding
    );
    const newY = Math.min(
      Math.max(padding, clientY - dragOffset.y),
      window.innerHeight - buttonHeight - padding - 60
    );
    
    setPosition({ x: newX, y: newY });
  }, [isDragging, dragOffset]);

  const handleDragEnd = useCallback(() => {
    if (isDragging && position && hasDragged) {
      savePosition(position.x, position.y);
    }
    setIsDragging(false);
    setTimeout(() => setHasDragged(false), 100);
  }, [isDragging, position, hasDragged]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => handleDragMove(e.clientX, e.clientY);
    const handleMouseUp = () => handleDragEnd();
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handleDragMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const handleTouchEnd = () => handleDragEnd();

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("touchmove", handleTouchMove);
    document.addEventListener("touchend", handleTouchEnd);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isDragging, handleDragMove, handleDragEnd]);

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
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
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

  const buttonStyle = position
    ? { left: position.x, top: position.y }
    : { right: 16, bottom: 80 };

  return (
    <>
      {!isOpen && (
        <div
          ref={buttonRef}
          className={`fixed z-50 select-none ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
          style={buttonStyle}
          onMouseDown={(e) => handleDragStart(e.clientX, e.clientY)}
          onTouchStart={(e) => {
            if (e.touches.length === 1) {
              handleDragStart(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          data-testid="button-open-chatbot"
        >
          <Button
            size="lg"
            onClick={() => {
              if (!hasDragged) setIsOpen(true);
            }}
            className="rounded-full shadow-lg gap-2 bg-amber-500 hover:bg-amber-600 text-white border-amber-600"
          >
            <Sparkles className="h-5 w-5" />
            <span className="font-medium">AI Guide</span>
          </Button>
        </div>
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
            <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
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
                        className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${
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
                      <div className="max-w-[85%] rounded-lg px-3 py-2 text-sm bg-muted whitespace-pre-wrap">
                        {streamingContent}
                        <span className="inline-block w-1 h-4 ml-1 bg-foreground animate-pulse" />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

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
