'use client';

import { useParams } from 'next/navigation';
import { ProductForm } from '@/components/ProductForm';

export default function ProductEditPage() {
  const { id } = useParams<{ id: string }>();
  return <ProductForm id={id} />;
}
