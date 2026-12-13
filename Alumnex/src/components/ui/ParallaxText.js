'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform, useMotionValue, useVelocity, useAnimationFrame, useInView } from 'framer-motion';
import { wrap } from '@motionone/utils';

function ParallaxText({ children, baseVelocity = 100 }) {
    const baseX = useMotionValue(0);
    const containerRef = useRef(null);
    const textRef = useRef(null);
    const [period, setPeriod] = useState(0);
    const isInView = useInView(containerRef);
    const { scrollY } = useScroll();
    const scrollVelocity = useVelocity(scrollY);
    const smoothVelocity = useSpring(scrollVelocity, {
        damping: 50,
        stiffness: 400,
    });
    const velocityFactor = useTransform(smoothVelocity, [0, 1000], [0, 5], {
        clamp: false,
    });
    const x = useTransform(baseX, value => (
        period ? `${-wrap(0, period, -value)}px` : '0px'
    ));
    const directionFactor = useRef(1);

    useEffect(() => {
        const text = textRef.current;
        if (!text) return undefined;

        const measure = () => {
            const style = window.getComputedStyle(text);
            const margin = Number.parseFloat(style.marginRight) || 0;
            setPeriod(text.getBoundingClientRect().width + margin);
        };
        measure();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        if (observer) observer.observe(text);
        window.addEventListener('resize', measure);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [children]);

    useAnimationFrame((t, delta) => {
        if (!isInView || !period) return;
        let moveBy = directionFactor.current * baseVelocity * (delta / 1000) * (period * 4 / 100);
        if (velocityFactor.get() < 0) {
            directionFactor.current = -1;
        }
        else if (velocityFactor.get() > 0) {
            directionFactor.current = 1;
        }
        moveBy += directionFactor.current * moveBy * velocityFactor.get();
        baseX.set(baseX.get() + moveBy);
    });

    return (<div className="parallax" ref={containerRef}>
      <motion.div className="scroller" style={{ x }}>
        <span ref={textRef}>{children} </span>
        <span>{children} </span>
        <span>{children} </span>
        <span>{children} </span>
      </motion.div>
    </div>);
}
export default ParallaxText;
