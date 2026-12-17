'use client';
import { motion } from 'framer-motion';

// Pops a picture in when it is scrolled into view. It fills the existing
// picture frame, so layout and styling stay as they are.
export default function PopImage({ children, order = 0 }) {
  return (
    <motion.div
      data-pop
      style={{ position: 'absolute', inset: 0 }}
      initial={{ opacity: 0, scale: 1.3 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ amount: 0.3, once: true }}
      transition={{ duration: 1.2, ease: [0.6, 0.05, 0.01, 0.9], delay: order * 0.2 }}
    >
      {children}
    </motion.div>
  );
}
