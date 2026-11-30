import Image from 'next/image';
import { KQ_QUIZ_SHOW_HOST } from '@/lib/kq-quiz-show-host';
import styles from './KqQuizShowPresenter.module.css';

export function KqQuizShowPresenter({ line }: { line: string }) {
  return <div className={styles.presenter}>
    <Image src={KQ_QUIZ_SHOW_HOST.portrait} alt="" width={48} height={48} unoptimized />
    <p><strong>{KQ_QUIZ_SHOW_HOST.displayName}</strong> {line}</p>
  </div>;
}
