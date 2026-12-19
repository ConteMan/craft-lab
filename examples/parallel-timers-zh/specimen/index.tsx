import { ParallelTimers } from '@craft-lab/parallel-timers';
import type { SpecimenProps } from '@craft-lab/types';

export default function ParallelSpecimen(props: SpecimenProps) {
  return <ParallelTimers {...props} locale="zh-CN" />;
}
