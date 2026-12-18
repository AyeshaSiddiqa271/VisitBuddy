import { MessageCircle } from 'lucide-react';
import { ChatPanel } from '@/components/smart/ChatPanel';
import { aiConfigured } from '@/lib/server/ai';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ask · VisitBuddy' };

export default function AskPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <MessageCircle className="h-6 w-6 text-teal-600" aria-hidden="true" />
          Ask your records
        </h1>
        <p className="mt-1 text-slate-600">
          Chat with everything you saved: visits, notes and smart notes. Only you can see them.
        </p>
      </div>
      <ChatPanel
        aiReady={aiConfigured()}
        suggestions={[
          'What were the main issues in my last visits?',
          'Which medicines is everyone taking?',
          'Who has allergies?',
          'What is still to do?',
        ]}
      />
      <p className="text-xs text-slate-500">
        The AI only reads what you saved. It is not a doctor: for anything worrying, call your doctor.
      </p>
    </div>
  );
}
