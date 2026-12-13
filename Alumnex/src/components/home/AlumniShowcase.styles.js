'use client';
import { motion } from 'framer-motion';
import { styled } from 'styled-components';
export const Wrapper = styled.section ``;
export const Inner = styled.div `
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 6.25rem auto 0;
  max-width: 1600px;
  width: 90%;

  h2 {
    color: var(--link-color);
    font-size: 1.25rem;
    font-weight: 500;
    text-transform: uppercase;
    margin-top: 6.5rem;
  }

  @media (max-width: 768px) {
    margin-top: 5rem;

    h2 {
      font-size: 1rem;
      font-weight: 500;
      margin-top: 3.75rem;
    }
  }
`;
export const ImageContainer = styled.div `
  max-width: 100%;
  margin: 0 auto;
  position: relative;
  width: 100%;
  height: clamp(23.75rem, 44vw, 35rem);
  overflow: hidden;
  border-radius: 0.75rem;

  img {
    object-fit: cover;
    border-radius: 0.75rem;
  }

  picture {
    position: absolute;
    inset: 0;
  }

  @media (max-width: 768px) {
    border-radius: 0.5rem;
    height: 23.75rem;
  }
`;
export const ParallaxImages = styled.div `
  position: relative;
  width: 100%;
  overflow: hidden;
  max-width: 53.7rem;
  margin: 3rem auto 0;

  span {
    color: #c9a16b;
    font-size: clamp(1.25rem, 3vw, 2rem);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .parallax-static {
    display: none;
  }

  @media (max-width: 900px) {
    .parallax {
      display: none;
    }

    .parallax-static {
      display: block;
      text-align: center;
      white-space: normal;
      line-height: 1.5;
    }
  }
`;
export const Div = styled(motion.div) `
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;

`;
