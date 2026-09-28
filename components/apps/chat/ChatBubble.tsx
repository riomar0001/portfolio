import type { ChatMessage } from "@/lib/chat/client";
import { cn } from "@/lib/cn";

export function ChatBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === "user";
  return (
    <div
      className={cn(
        "max-w-[86%] border border-white/70 px-3.5 py-2.5 text-[14px] leading-normal whitespace-pre-wrap text-pretty",
        mine
          ? "self-end rounded-[16px_16px_4px_16px] bg-azure text-white"
          : "self-start rounded-[16px_16px_16px_4px] bg-white/62 text-ink",
      )}
    >
      {message.content}
    </div>
  );
}
