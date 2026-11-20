import {notFound} from 'next/navigation';
import {RecognitionCheck} from '@/components/RecognitionCheck';
export default function Diagnostics(){if(process.env.NODE_ENV==='production')notFound();return <RecognitionCheck/>;}
