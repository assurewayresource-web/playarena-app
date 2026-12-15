'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { TicketRow } from '@/lib/backend/types';

import { inputClass } from '../../Overlay';
import { Button, Card, Pill, Segmented } from '../../ui';
import { AdminTitle, ErrorNote, LoadState, Panel, useAction, useAdminData } from '../kit';

const when = (iso: string, lang: string) => new Date(iso).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Support inbox (app: admin/support + support-ticket). The reply shows in the player's Help centre with a notification. */
export function SupportPage() {
  const { t, lang } = useT();
  const data = useAdminData(() => backend.tickets(), []);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <AdminTitle title={t('admin.support')} />
      <LoadState loaded={data}>
        {() => {
          const all = data.data!;
          const list = filter === 'open' ? all.filter((x) => x.status === 'open') : all;
          const ticket = all.find((x) => x.code === open) ?? null;
          return (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_1fr]">
              <div>
                <div className="mb-3">
                  <Segmented
                    label={t('admin.support')}
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { value: 'open', label: `${t('admin.ticketOpen')} · ${all.filter((x) => x.status === 'open').length}` },
                      { value: 'all', label: `${t('web.admin.allTickets')} · ${all.length}` },
                    ]}
                  />
                </div>
                {list.length === 0 ? (
                  <Card className="p-8 text-center text-muted">{t('admin.supportNone')}</Card>
                ) : (
                  <Card className="divide-y divide-line overflow-hidden">
                    {list.map((x) => (
                      <button key={x.code} type="button" onClick={() => setOpen(x.code)} className={`block w-full px-4 py-3 text-left hover:bg-bg3 ${open === x.code ? 'bg-primary50' : ''}`}>
                        <span className="flex items-center gap-2">
                          <span className="flex-1 truncate text-[14px] font-bold">{x.customer_name || t('admin.deletedUser')}</span>
                          <TicketPill status={x.status} />
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] text-ink2">{x.message}</span>
                        <span className="mt-0.5 block text-[12px] text-muted">
                          {x.code} · {t(`web.help.topics.${x.topic}`)} · {when(x.created_at, lang)}
                        </span>
                      </button>
                    ))}
                  </Card>
                )}
              </div>
              {ticket ? <TicketView key={ticket.code} ticket={ticket} /> : <Card className="hidden p-8 text-center text-muted lg:block">{t('web.admin.pickTicket')}</Card>}
            </div>
          );
        }}
      </LoadState>
    </>
  );
}

function TicketPill({ status }: { status: TicketRow['status'] }) {
  const { t } = useT();
  return <Pill tone={status === 'open' ? 'warning' : status === 'answered' ? 'primary' : 'neutral'}>{t(status === 'open' ? 'admin.ticketOpen' : status === 'answered' ? 'admin.ticketAnswered' : 'admin.ticketClosed')}</Pill>;
}

function TicketView({ ticket }: { ticket: TicketRow }) {
  const { t, lang } = useT();
  const [reply, setReply] = useState('');
  const [sent, setSent] = useState(false);
  const act = useAction();
  const send = async (close: boolean) => {
    const r = await act.run(() => backend.replyTicket(ticket.code, reply.trim() || ticket.reply || '', close).then(() => true));
    if (r) {
      setSent(true);
      setReply('');
    }
  };
  return (
    <Panel title={ticket.code} sub={`${t('admin.ticketFrom', { name: ticket.customer_name || t('admin.deletedUser') })} · ${t('admin.ticketTopic', { topic: t(`web.help.topics.${ticket.topic}`) })}`} actions={<TicketPill status={ticket.status} />}>
      <div className="rounded-xl bg-bg3 p-4">
        <p className="whitespace-pre-wrap text-[15px]">{ticket.message}</p>
        <p className="mt-2 text-[12px] text-muted">{when(ticket.created_at, lang)}</p>
      </div>
      {ticket.reply && (
        <div className="mt-3 rounded-xl bg-primary50 p-4">
          <p className="text-[12px] font-bold text-primary">{t('web.help.teamReply')}</p>
          <p className="mt-1 whitespace-pre-wrap text-[15px]">{ticket.reply}</p>
          {ticket.replied_at && <p className="mt-2 text-[12px] text-muted">{when(ticket.replied_at, lang)}</p>}
        </div>
      )}
      {sent && <p className="mt-3 text-[14px] font-semibold text-success">{t('admin.replySent')}</p>}
      {ticket.status !== 'closed' && (
        <>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink2">{t('admin.yourReply')}</span>
            <textarea rows={4} value={reply} maxLength={1000} onChange={(e) => setReply(e.target.value)} className={`${inputClass(false)} h-auto py-3`} />
          </label>
          <ErrorNote text={act.error} />
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="sm:flex-1" disabled={act.busy || (!ticket.reply && reply.trim().length < 2)} onClick={() => void send(true)}>
              {t('admin.closeTicket')}
            </Button>
            <Button className="sm:flex-1" disabled={act.busy || reply.trim().length < 2} onClick={() => void send(false)}>
              {t('admin.sendReply')}
            </Button>
          </div>
        </>
      )}
    </Panel>
  );
}
