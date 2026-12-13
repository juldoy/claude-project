import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

const blob = 'absolute rounded-full blur-[100px] opacity-55 will-change-transform';

export function AuroraBackground() {
  const [c1, c2] = useStore((s) => s.accent);
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-[#07060d]">
      <motion.div
        className={`${blob} h-[60vmax] w-[60vmax] -top-[20vmax] -left-[15vmax]`}
        initial={{ backgroundColor: c1 }}
        animate={{ backgroundColor: c1, x: [0, 80, -40, 0], y: [0, 60, 20, 0] }}
        transition={{ backgroundColor: { duration: 1.6 }, default: { duration: 22, repeat: Infinity, ease: 'easeInOut' } }}
      />
      <motion.div
        className={`${blob} h-[55vmax] w-[55vmax] -bottom-[25vmax] -right-[10vmax]`}
        initial={{ backgroundColor: c2 }}
        animate={{ backgroundColor: c2, x: [0, -70, 30, 0], y: [0, -50, 10, 0] }}
        transition={{ backgroundColor: { duration: 1.6 }, default: { duration: 26, repeat: Infinity, ease: 'easeInOut' } }}
      />
      <motion.div
        className={`${blob} h-[35vmax] w-[35vmax] top-[30%] left-[40%] opacity-30`}
        initial={{ backgroundColor: '#6d28d9' }}
        animate={{ backgroundColor: '#6d28d9', x: [0, 120, -80, 0], y: [0, -40, 60, 0], scale: [1, 1.2, 0.9, 1] }}
        transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgb(7_6_13/0.7)_100%)]" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
