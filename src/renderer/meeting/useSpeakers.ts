import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LiveSegment, SpeakerName } from '@shared/meeting-live';
import { t } from '../i18n';

/** Số màu người nói khai báo trong styles.css (--spk-0..5). */
const SPEAKER_COLORS = 6;

/** FR-SPK-001, 002: tên và màu người nói theo thứ tự xuất hiện; dùng chung màn họp và màn chi tiết. */
export function useSpeakers(meetingId: string, segments: readonly LiveSegment[]) {
  const [speakers, setSpeakers] = useState<SpeakerName[]>([]);
  // Nhãn người nói mới xuất hiện thì tải lại danh sách (thứ tự = thứ tự xuất hiện trong cuộc họp).
  const labelKey = useMemo(
    () => [...new Set(segments.map((s) => s.speakerLabel).filter((l): l is string => l !== null))].join('|'),
    [segments],
  );
  useEffect(() => {
    void window.api.invoke('speaker:list', meetingId).then(setSpeakers);
  }, [meetingId, labelKey]);

  const speakerIndex = useMemo(() => new Map(speakers.map((s, i) => [s.label, i])), [speakers]);
  const speakerName = useCallback(
    (label: string | null) => {
      if (label === null) return t('meeting.unknownSpeaker');
      const i = speakerIndex.get(label);
      const custom = i === undefined ? null : speakers[i]?.displayName;
      return custom || t('meeting.speaker', { n: (i ?? speakerIndex.size) + 1 });
    },
    [speakerIndex, speakers],
  );
  const speakerColor = useCallback(
    (label: string | null) => {
      const i = label === null ? undefined : speakerIndex.get(label);
      return i === undefined ? null : i % SPEAKER_COLORS;
    },
    [speakerIndex],
  );
  return { speakers, setSpeakers, speakerName, speakerColor };
}
