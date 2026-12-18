import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  GitBranch,
  Laptop,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users
} from 'lucide-react';
import GridContainer from '../GridContainer';
import CopyButton from '../CopyButton';
import { BASE_URL, ENDPOINT_URL } from '../../data/switchconvoData';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 380, damping: 32 };
const VIEWPORT = { once: true, amount: 0.08 };

const GOAL_GUIDES = [
  {
    id: 'chat',
    label: '1. Switch AI Chats',
    subtitle: 'Claude ↔ Gemini ↔ ChatGPT',
    icon: MessageSquare,
    whenToUse: 'You hit a rate limit or want a second opinion in another AI chat without copy-pasting.',
    steps: [
      {
        title: 'Save your current chat',
        say: 'switchconvo grab',
        whatHappens: 'Saves only this chat (recent turns, code blocks, decisions). Other chats are ignored.'
      },
      {
        title: 'Open your other AI app',
        say: 'switchconvo continue',
        whatHappens: 'Loads the exact thread and picks up right where you stopped.'
      }
    ],
    tip: 'Working on multiple topics? Give it a name: "switchconvo grab landing-page" and "switchconvo continue landing-page".'
  },
  {
    id: 'same-laptop',
    label: '2. Switch IDE / CLI (Same Laptop)',
    subtitle: 'Cursor ↔ Claude Code ↔ Antigravity',
    icon: Laptop,
    whenToUse: 'You are coding in one IDE/CLI and want to switch to another coding agent on the same computer.',
    steps: [
      {
        title: 'Snapshot your project context',
        say: 'switchconvo grab project auth-fix',
        whatHappens: 'Saves your git branch, commit, changed files, task checklist, failing test error, and chat.'
      },
      {
        title: 'Open the second IDE or CLI in the same folder',
        say: 'switchconvo continue project auth-fix',
        whatHappens: 'Detects your files are already on disk, skips patching, and resumes coding immediately.'
      }
    ],
    tip: 'Zero file uploads needed on the same computer—the second agent immediately knows what you changed and why.'
  },
  {
    id: 'other-laptop',
    label: '3. Move to Another Laptop',
    subtitle: 'Laptop A → Laptop B (Uncommitted Code)',
    icon: UploadCloud,
    whenToUse: 'You have uncommitted edits on Laptop A and want to continue on Laptop B without pushing messy WIP commits.',
    steps: [
      {
        title: 'Upload your uncommitted git diff (encrypted)',
        say: `git diff | curl -X POST "${BASE_URL}/api/patches" -H "Authorization: Bearer $SWITCHCONVO_TOKEN" -H "Content-Type: text/x-diff" --data-binary @-`,
        whatHappens: 'Strips .env/keys, scrubs secrets, encrypts your diff, and gives you a patch_id.'
      },
      {
        title: 'Save the project with that patch_id',
        say: 'switchconvo grab project auth-fix with patch_id patch_xxx',
        whatHappens: 'Links your encrypted diff to the saved project context and conversation.'
      },
      {
        title: 'Resume safely on Laptop B',
        say: 'switchconvo continue project auth-fix',
        whatHappens: 'Checks your git commit, dry-runs git apply --check, asks you to confirm, then applies your edits.'
      }
    ],
    tip: 'If Laptop B is on a different git commit, SwitchConvo never overwrites your work—it offers to create a safe branch first.'
  },
  {
    id: 'teammate',
    label: '4. Hand Off to a Teammate',
    subtitle: 'Dev A → Dev B (One-Time Share)',
    icon: Users,
    whenToUse: 'You want a teammate to take over a bug or feature with both your code changes and your AI reasoning.',
    steps: [
      {
        title: 'Grab your project (with or without a patch)',
        say: 'switchconvo grab project bug-402',
        whatHappens: 'Packages the conversation, files, diagnostics, and any attached patch into your vault.'
      },
      {
        title: 'Generate a one-time share code',
        say: 'switchconvo share bug-402',
        whatHappens: 'Creates an encrypted code like sc_9f3a12bc4d5e_... that expires in 60 minutes and burns after 1 use.'
      },
      {
        title: 'Send the command to your teammate',
        say: 'switchconvo continue share:sc_9f3a12bc4d5e_...',
        whatHappens: 'Your teammate loads the full context (and patch) in their own IDE. The share then self-destructs.'
      }
    ],
    tip: 'Changed your mind before they open it? Say "switchconvo revoke sc_..." to cancel the share immediately.'
  }
];

const CHEAT_SHEET = [
  { cmd: 'switchconvo grab', desc: 'Save current chat to default slot' },
  { cmd: 'switchconvo continue', desc: 'Resume your latest saved chat' },
  { cmd: 'switchconvo grab project <name>', desc: 'Save chat + git repo, files, plan & errors' },
  { cmd: 'switchconvo continue project <name>', desc: 'Resume project safely in another IDE/CLI' },
  { cmd: 'switchconvo share <name>', desc: 'Create a 1-time encrypted teammate share code' },
  { cmd: 'switchconvo continue share:<code>', desc: 'Open a teammate’s shared chat or project' },
  { cmd: 'switchconvo list', desc: 'See all saved slots in your vault' },
  { cmd: 'switchconvo drop <name>', desc: 'Delete one slot (or "drop all" to clear)' }
];

const SAFETY_PROMISES = [
  'Only the current chat is saved — your other chats and AI global memory are never imported.',
  'Sensitive files (.env, *.pem, *.key, credentials.json, node_modules) are automatically stripped.',
  'API keys, JWTs, and Bearer tokens are automatically redacted before encryption.',
  'Local git files are never overwritten blindly — SwitchConvo always dry-runs and asks first.'
];

export default function UserManual() {
  const [selectedGoal, setSelectedGoal] = useState(GOAL_GUIDES[0].id);
  const current = GOAL_GUIDES.find((g) => g.id === selectedGoal) || GOAL_GUIDES[0];

  return (
    <section
      id="user-manual"
      className="scroll-mt-32 border-b border-slate-200/90 bg-white py-16 lg:py-20"
    >
      <GridContainer>
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.45, ease: EASE }}
          className="mb-8 space-y-2.5 max-w-3xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <BookMarked className="h-3.5 w-3.5" />
            <span>Plain-English User Manual</span>
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-[-0.025em] leading-[1.18] text-[#0F172A]">
            How to use SwitchConvo in 60 seconds.
          </h2>
          <p className="text-base text-[#475569] leading-relaxed">
            No jargon. Connect once with the same email, then pick what you want to do below and
            copy the exact phrase into your AI chat, IDE, or CLI.
          </p>
        </motion.div>

        {/* Step 0: Connect Once Banner */}
        <div className="mb-8 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>One-Time Setup (Works Everywhere)</span>
              </div>
              <h3 className="text-lg font-semibold text-[#0F172A]">
                Add one URL, sign in with the same Google or GitHub email.
              </h3>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                Paste the URL into Claude, Gemini, Cursor, Claude Code, Antigravity, or OpenCode.
                Every tool signed into the same email shares your private encrypted vault.
              </p>
            </div>
            <div className="lg:col-span-5 flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
              <code className="truncate font-mono text-xs font-medium text-[#0F172A]">
                {ENDPOINT_URL}
              </code>
              <CopyButton
                text={ENDPOINT_URL}
                label="Copy URL"
                copiedLabel="Copied"
                className="py-1 px-2.5 text-[11px] shrink-0"
              />
            </div>
          </div>
        </div>

        {/* Interactive "Pick Your Goal" Manual */}
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          {/* Goal Selector Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 border-b border-slate-200/90 bg-[#F8FAFC] p-3">
            {GOAL_GUIDES.map((goal) => {
              const Icon = goal.icon;
              const isActive = goal.id === selectedGoal;
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setSelectedGoal(goal.id)}
                  className={`relative rounded-xl p-3 text-left transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-[#475569] hover:bg-slate-100/80 hover:text-[#0F172A]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="user-manual-goal-tab"
                      transition={SPRING}
                      className="absolute inset-0 rounded-xl bg-[#0F172A]"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-2">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#60A5FA]' : 'text-[#64748B]'}`}
                    />
                    <span className="text-xs font-semibold">{goal.label}</span>
                  </div>
                  <div
                    className={`relative z-10 mt-1 pl-6 font-mono text-[10px] ${
                      isActive ? 'text-white/75' : 'text-[#64748B]'
                    }`}
                  >
                    {goal.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Goal Steps */}
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="p-5 sm:p-7 space-y-6"
          >
            <div className="rounded-xl border border-[#1D4ED8]/15 bg-[#1D4ED8]/[0.04] px-4 py-3 text-xs sm:text-sm text-[#1E3A8A]">
              <span className="font-semibold">When to use this: </span>
              {current.whenToUse}
            </div>

            <div className="space-y-3.5">
              {current.steps.map((step, idx) => (
                <div
                  key={step.title}
                  className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] font-mono text-[11px] font-semibold text-white">
                      {idx + 1}
                    </span>
                    <h4 className="text-sm font-semibold text-[#0F172A]">{step.title}</h4>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/90 bg-white px-3.5 py-2">
                    <code className="overflow-x-auto font-mono text-xs text-[#1D4ED8] whitespace-nowrap">
                      {step.say}
                    </code>
                    <CopyButton
                      text={step.say}
                      label="Copy"
                      copiedLabel="Copied"
                      className="py-1 px-2.5 text-[10px] shrink-0"
                    />
                  </div>

                  <p className="text-xs leading-relaxed text-[#475569]">
                    <span className="font-medium text-[#0F172A]">What happens: </span>
                    {step.whatHappens}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-black/[0.07] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569]">
              <GitBranch className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
              <span>
                <strong className="text-[#0F172A]">Pro Tip:</strong> {current.tip}
              </span>
            </div>
          </motion.div>
        </div>

        {/* Bottom Row: 1-Page Command Cheat Sheet + Plain-English Safety Promises */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                All Everyday Commands (Cheat Sheet)
              </h3>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                8 phrases
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CHEAT_SHEET.map((item) => (
                <div
                  key={item.cmd}
                  className="rounded-xl border border-black/[0.07] bg-white p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="truncate font-mono text-[11px] font-semibold text-[#1D4ED8]">
                      {item.cmd}
                    </code>
                    <CopyButton
                      text={item.cmd}
                      label="Copy"
                      copiedLabel="Done"
                      className="py-0.5 px-2 text-[10px] shrink-0"
                    />
                  </div>
                  <p className="text-[11px] leading-snug text-[#475569]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
              <h3 className="text-base font-semibold text-[#0F172A]">
                Built-In Safety Guarantees
              </h3>
            </div>
            <ul className="space-y-3">
              {SAFETY_PROMISES.map((rule) => (
                <li key={rule} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#475569]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
            <div className="pt-1 flex items-center gap-1.5 text-[11px] font-medium text-[#0F172A]">
              <span>Need exact setup configs?</span>
              <a
                href="#install"
                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
              >
                <span>Jump to Installation</span>
                <ArrowRight className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      </GridContainer>
    </section>
  );
}
