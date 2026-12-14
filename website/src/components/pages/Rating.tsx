'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { bookingTitle, bookingWhen, venueName } from '@/lib/bookingText';
import { useBookings, type Booking } from '@/stores/bookings';

import { Icon } from '../Icon';
import { Modal } from '../Overlay';
import { Button, Chip } from '../ui';

export const RATING_TAGS = ['clean', 'lighting', 'onTime', 'staff', 'equipment'] as const;

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const { t } = useT();
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={t('web.rate.starsLabel', { count: value })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} strokeWidth={1} className={i <= value ? 'text-accent' : 'text-line2'} />
      ))}
    </span>
  );
}

/** Web page 23 — Rate your experience (app screen 32), offered after a completed booking. */
export function RateDialog({ booking: b, onClose }: { booking: Booking; onClose: () => void }) {
  const { t, lang } = useT();
  const rate = useBookings((s) => s.rate);
  const skip = useBookings((s) => s.skipRating);
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const notNow = () => {
    skip(b.id);
    onClose();
  };
  return (
    <Modal title={t('web.rate.title')} onClose={notNow}>
      <p className="text-[14px] text-muted">
        {bookingTitle(b, t)} · {bookingWhen(b, t, lang)} · {venueName(b.venueId, lang)}
      </p>
      <div role="radiogroup" aria-label={t('web.rate.title')} className="mt-5 flex justify-center gap-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={stars === i}
            aria-label={t('web.rate.starsLabel', { count: i })}
            onClick={() => setStars(i)}
            className="rounded-lg p-0.5 hover:scale-110"
          >
            <Icon name="star" size={40} strokeWidth={1} className={i <= stars ? 'text-accent' : 'text-line2'} />
          </button>
        ))}
      </div>
      <p className="mt-1 h-6 text-center font-bold">{stars ? t(`web.rate.level.${stars}`) : ''}</p>
      <p className="mt-4 mb-2 text-[13px] font-semibold text-ink2">{t('web.rate.wentWell')}</p>
      <div className="flex flex-wrap gap-2">
        {RATING_TAGS.map((tag) => (
          <Chip key={tag} selected={tags.includes(tag)} onClick={() => setTags((x) => (x.includes(tag) ? x.filter((y) => y !== tag) : [...x, tag]))}>
            {t(`web.rate.tags.${tag}`)}
          </Chip>
        ))}
      </div>
      <label className="mt-4 block text-[13px] font-semibold text-ink2">
        {t('web.rate.comment')}
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value.slice(0, 500))}
          rows={3}
          className="mt-1.5 w-full rounded-xl border border-line2 p-3 text-[15px] font-normal outline-none focus:border-primary focus:ring-4 focus:ring-primary50"
        />
      </label>
      <div className="mt-5 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={notNow}>
          {t('web.rate.notNow')}
        </Button>
        <Button
          className="flex-1"
          disabled={!stars}
          onClick={() => {
            // TODO(backend): store the rating against the booking and the venue.
            rate(b.id, { stars, tags, comment: comment.trim() });
            onClose();
          }}
        >
          {t('web.rate.submit')}
        </Button>
      </div>
    </Modal>
  );
}
