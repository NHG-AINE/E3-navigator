import { Button } from "@/components/ui/button";
import { Calendar } from "lucide-react";

interface DaySelectorProps {
  selectedDay: number;
  onSelectDay: (day: number) => void;
}

export function DaySelector({ selectedDay, onSelectDay }: DaySelectorProps) {
  const days = [
    { day: 1, date: "Wed, 15 Apr", label: "Day 1" },
    { day: 2, date: "Thu, 16 Apr", label: "Day 2" },
  ];

  return (
    <div className="flex gap-2 p-1 bg-muted/50 rounded-lg">
      {days.map(({ day, date, label }) => (
        <Button
          key={day}
          variant={selectedDay === day ? "default" : "ghost"}
          className="flex-1 flex flex-col items-center py-3 h-auto"
          onClick={() => onSelectDay(day)}
          data-testid={`button-day-${day}`}
        >
          <span className="text-xs opacity-80">{label}</span>
          <span className="font-semibold">{date}</span>
        </Button>
      ))}
    </div>
  );
}
