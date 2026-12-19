'use client';

import { useParams } from 'next/navigation';

import { RecordDetailPage } from '@/components/history/saved/record-detail-page';

export default function SavedRecordRoute() {
  const { id } = useParams<{ id: string }>();
  return <RecordDetailPage key={id} id={id} />;
}
