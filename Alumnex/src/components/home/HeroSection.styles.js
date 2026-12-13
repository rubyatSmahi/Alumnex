'use client';
import { styled } from 'styled-components';
import hero_background from '../../../public/images/grid_background.png';
export const Wrapper = styled.section `
  margin-top: 6.25rem;
`;
export const Inner = styled.div `
  background: url(${hero_background.src}) no-repeat;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 90%;
  max-width: 1600px;
  margin: 0 auto;
  text-align: center;
  background-position: top center;
  background-size: contain;
`;
export const HeroTextContainer = styled.div `
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 2rem;
  width: 100%;

  h1 {
    font-size: clamp(2.5rem, 6vw, 6rem);
    font-weight: 400;
    line-height: 1.1;
    text-wrap: balance;
  }

  p {
    max-width: 41.75rem;
    color: #bdbdbd;
    font-size: 1.5rem;
    font-weight: 400;
    margin: 0 auto;
  }

  @media (max-width: 768px) {
    gap: 1rem;
    padding-bottom: 1.5rem;
    h1 {
      font-size: 2.5rem;
      font-weight: 400;
    }

    p {
      font-size: 1rem;
      line-height: 1.5rem;
    }
  }
`;
