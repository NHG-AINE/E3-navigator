import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ThumbsUp, MessageCircle, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { QRCodeSVG } from "qrcode.react";
import type { SessionQuestion, Session } from "@shared/schema";
import e3Logo from "@assets/e3_logo.png";

export default function QADisplay() {
  const [, params] = useRoute("/qa-display/:sessionId");
  const sessionId = params?.sessionId;

  const { data: questions = [] } = useQuery<SessionQuestion[]>({
    queryKey: ['/api/questions/display', sessionId],
    queryFn: async () => {
      const res = await fetch(`/api/questions/${sessionId}`);
      return res.json();
    },
    enabled: !!sessionId,
    refetchInterval: 3000,
  });

  const { data: sessions = [] } = useQuery<Session[]>({
    queryKey: ['/api/sessions'],
  });

  const session = sessions.find(s => s.id === sessionId);
  const focusedQuestion = questions.find(q => q.isFocused);
  const otherQuestions = questions
    .filter(q => !q.isFocused && !q.isAnswered)
    .sort((a, b) => b.votes - a.votes || new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  const answeredQuestions = questions
    .filter(q => q.isAnswered && !q.isFocused)
    .sort((a, b) => b.votes - a.votes);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a1628] via-[#102040] to-[#0a1628] text-white overflow-hidden">
      <header className="p-6 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-4">
          <img src={e3Logo} alt="E3 Logo" className="h-16 w-auto" />
          <div>
            <h1 className="text-2xl font-bold text-orange-400">Live Q&A</h1>
            {session && (
              <p className="text-lg text-white/80">{session.title}</p>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-2 text-cyan-400">
            <MessageCircle className="w-6 h-6" />
            <span className="text-2xl font-bold">{questions.length}</span>
            <span className="text-lg">questions</span>
          </div>
        </div>
      </header>

      <main className="p-6 h-[calc(100vh-120px)] flex flex-col gap-6">
        {focusedQuestion && (
          <div className="flex-shrink-0">
            <div className="text-sm uppercase tracking-wider text-cyan-400 mb-2 flex items-center gap-2">
              <span className="inline-block w-2 h-2 bg-cyan-400 rounded-full animate-pulse" />
              Current Question
            </div>
            <Card className="bg-gradient-to-r from-orange-500/20 to-cyan-500/20 border-2 border-orange-400 p-8">
              <p className="text-3xl font-medium leading-relaxed text-white">
                {focusedQuestion.questionText}
              </p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-lg text-white/60">
                  {focusedQuestion.authorName || "Anonymous"}
                </span>
                <div className="flex items-center gap-2 text-orange-400">
                  <ThumbsUp className="w-6 h-6" />
                  <span className="text-2xl font-bold">{focusedQuestion.votes}</span>
                </div>
              </div>
            </Card>
          </div>
        )}

        <div className="flex-1 overflow-hidden">
          <div className="text-sm uppercase tracking-wider text-white/60 mb-3">
            {focusedQuestion ? "Up Next" : "Questions"} ({otherQuestions.length})
          </div>
          <div className="flex flex-wrap gap-4 overflow-y-auto h-full pb-4 content-start">
            {otherQuestions.map((question, index) => (
              <Card 
                key={question.id} 
                className={`bg-white/5 border-white/10 p-5 transition-all w-[300px] flex-shrink-0 ${
                  index === 0 && !focusedQuestion ? 'border-cyan-400/50 bg-cyan-500/10' : ''
                }`}
              >
                <p className="text-lg text-white/90 line-clamp-3 mb-3">
                  {question.questionText}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white/50 truncate max-w-[60%]">
                    {question.authorName || "Anonymous"}
                  </span>
                  <div className="flex items-center gap-1.5 text-cyan-400">
                    <ThumbsUp className="w-4 h-4" />
                    <span className="font-semibold">{question.votes}</span>
                  </div>
                </div>
              </Card>
            ))}

            {otherQuestions.length === 0 && !focusedQuestion && (
              <div className="w-full flex flex-col items-center justify-center py-20 text-white/40">
                <MessageCircle className="w-16 h-16 mb-4" />
                <p className="text-xl">No questions yet</p>
                <p className="text-lg mt-2">Scan the QR code to ask a question!</p>
              </div>
            )}
          </div>
        </div>

        {answeredQuestions.length > 0 && (
          <div className="flex-shrink-0 border-t border-white/10 pt-4">
            <div className="text-sm uppercase tracking-wider text-green-400/60 mb-2 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Answered ({answeredQuestions.length})
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {answeredQuestions.slice(0, 5).map((question) => (
                <Badge 
                  key={question.id} 
                  variant="outline" 
                  className="flex-shrink-0 bg-green-500/10 border-green-500/30 text-green-400 px-3 py-1.5 text-sm"
                >
                  <CheckCircle2 className="w-3 h-3 mr-1.5" />
                  <span className="truncate max-w-[200px]">{question.questionText}</span>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </main>

      <div className="fixed bottom-20 left-6 z-50">
        <div className="bg-white p-3 rounded-lg shadow-xl">
          <QRCodeSVG
            value={`${window.location.origin}/schedule?session=${sessionId}&qa=true`}
            size={160}
            level="H"
          />
        </div>
        <p className="text-sm text-white/80 text-center mt-2 max-w-[160px] font-medium">
          Scan to ask a question
        </p>
      </div>

      <footer className="fixed bottom-0 left-0 right-0 bg-black/50 backdrop-blur-sm border-t border-white/10 py-3 px-6">
        <div className="flex items-center justify-between">
          <p className="text-sm text-white/40 ml-32">
            NHG Health E3 Conference 2026 | Group Clinical Education
          </p>
          <p className="text-sm text-cyan-400">
            Upvote questions you want answered!
          </p>
        </div>
      </footer>
    </div>
  );
}
