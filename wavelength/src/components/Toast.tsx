import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { useStore } from '../store/useStore';

export function Toast() {
  const { toast, notify } = useStore();
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => notify(null), 3200);
    return () => clearTimeout(id);
  }, [toast, notify]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast} initial={{ y: -20, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -20, opacity: 0 }} className="glass rounded-full bg-black/60 px-5 py-3 text-sm font-semibold shadow-2xl">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
