import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';

// Taches fixes : seule la couleur change (fondu) quand la chanson change. Pas d'animation continue.
const blob = 'absolute rounded-full blur-[80px] opacity-55';

export function AuroraBackground() {
  const [c1, c2] = useStore((s) => s.accent);
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-[#07060d]">
      <motion.div
        className={`${blob} h-[60vmax] w-[60vmax] -top-[20vmax] -left-[15vmax]`}
        initial={{ backgroundColor: c1 }}
        animate={{ backgroundColor: c1 }}
        transition={{ duration: 1.6 }}
      />
      <motion.div
        className={`${blob} h-[55vmax] w-[55vmax] -bottom-[25vmax] -right-[10vmax]`}
        initial={{ backgroundColor: c2 }}
        animate={{ backgroundColor: c2 }}
        transition={{ duration: 1.6 }}
      />
      <div className={`${blob} h-[35vmax] w-[35vmax] top-[30%] left-[40%] bg-[#6d28d9] opacity-30`} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgb(7_6_13/0.7)_100%)]" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
