import { renderChatMarkdown } from '@/lib/chat/render-markdown';
export function MessageText({ text }: { text: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed break-words [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
      {renderChatMarkdown(text)}
    </div>
  );
}
