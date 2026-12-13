'use client';
import { styled } from 'styled-components';
export const Wrapper = styled.section `
  margin-top: 11.25rem;

  @media (max-width: 768px) {
    margin-top: 6.25rem;
  }
`;
export const Inner = styled.div `
  width: 90%;
  max-width: 1600px;
  margin: 0 auto 8.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;

  @media (max-width: 768px) {
    margin-bottom: 6rem;
  }
`;
export const Header = styled.header `
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  max-width: 56rem;
  margin: 0 auto 7.75rem;
  text-align: center;

  h1 {
    font-size: 4.75rem;
    font-weight: 400;
  }

  p {
    max-width: 41.75rem;
    color: var(--link-color);
    font-size: 1.25rem;
    font-weight: 400;
    line-height: 1.75rem;
  }

  @media (max-width: 1024px) {
    margin-bottom: 5rem;

    h1 {
      font-size: 3.5rem;
    }
  }

  @media (max-width: 768px) {
    margin-bottom: 5rem;

    h1 {
      font-size: 2.25rem;
    }

    p {
      font-size: 1rem;
      line-height: 1.5rem;
    }
  }
`;
export const BannerCtn = styled.div `
  margin-bottom: 5rem;
  width: 100%;
  position: relative;
  height: 38.4375rem;
  overflow: hidden;
  border-radius: 0.75rem;

  img {
    border-radius: 0.75rem;
    object-fit: cover;
  }

  @media (max-width: 1024px) {
    height: 30rem;
    margin-bottom: 3.5rem;
  }

  @media (min-width: 769px) and (max-width: 900px) {
    height: 27rem;
  }

  @media (max-width: 768px) {
    height: 23rem;
  }
`;
export const Edges = styled.div `
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5rem;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
    gap: 2rem;
  }

  @media (min-width: 769px) and (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > :last-child {
      grid-column: 1 / -1;
      max-width: 32rem;
      margin: 0 auto;
    }
  }
`;
export const Edge = styled.div `
  display: flex;
  flex-direction: column;
  gap: 0.62rem;

  p {
    max-width: 26rem;
    color: var(--link-color);
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.5rem;
  }
`;
export const Title = styled.div `
  display: flex;
  gap: 0.5rem;
  align-items: center;

  h3 {
    font-size: 1.5rem;
    font-weight: 500;
  }
`;
export const BriefNote = styled.div `
  padding: 8.25rem 4.5rem;
  background: var(--burgundy);

  p {
    color: var(--white);
    font-size: clamp(3.5rem, 6.5vw, 8rem);
    font-weight: 400;
    max-width: 1600px;
    line-height: 1.1;
  }

  @media (max-width: 1024px) {
    padding: 4rem 3rem;

    p {
      font-size: clamp(3rem, 7vw, 4.5rem);
      line-height: 1.1;
    }
  }

  @media (max-width: 768px) {
    padding: 2rem 1.5rem;

    p {
      font-size: clamp(2.5rem, 7vw, 4.5rem);
      line-height: 1.1;
    }
  }
`;
