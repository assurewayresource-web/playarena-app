'use client';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import { useSession } from '@/stores/session';

import { Card } from '../../ui';
import { AdminTitle, LoadState, useAdminData } from '../kit';

/** Activity log: the last 100 admin changes from `audit_log` (brief §13: every admin write is logged). */
export function ActivityPage() {
  const { t, lang } = useT();
  const me = useSession((s) => s.user?.uid);
  const data = useAdminData(() => backend.audit(), []);
  const action = (a: string) => {
    const key = `web.admin.action_${a}`;
    const text = t(key);
    return text === key ? a : text;
  };
  const entity = (e: string) => {
    const key = `web.admin.entity_${e}`;
    const text = t(key);
    return text === key ? e : text;
  };
  return (
    <>
      <AdminTitle title={t('web.admin.activity')} sub={t('web.admin.activitySub')} />
      <LoadState loaded={data}>
        {() =>
          data.data!.length === 0 ? (
            <Card className="p-8 text-center text-muted">{t('web.admin.noActivity')}</Card>
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-[14px]">
                <thead className="bg-bg3 text-[12px] text-muted">
                  <tr>
                    <th className="px-5 py-2 font-semibold">{t('web.admin.when')}</th>
                    <th className="py-2 font-semibold">{t('web.admin.what')}</th>
                    <th className="py-2 font-semibold">{t('web.admin.item')}</th>
                    <th className="px-5 py-2 font-semibold">{t('web.admin.who')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.data!.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap px-5 py-2.5 text-muted">{new Date(a.created_at).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
                      <td className="py-2.5 font-semibold">
                        {action(a.action)} · {entity(a.entity)}
                      </td>
                      <td className="py-2.5">{a.entity_id}</td>
                      <td className="px-5 py-2.5 text-muted">{a.actor_id === me ? t('web.admin.you') : `${a.actor_id.slice(0, 8)}…`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )
        }
      </LoadState>
    </>
  );
}
