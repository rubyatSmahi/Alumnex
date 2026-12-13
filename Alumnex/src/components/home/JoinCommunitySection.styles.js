'use client';
import { styled } from 'styled-components';
export const Wrapper = styled.section `
  margin-top: 8.56rem;
  background: var(--burgundy);
`;
export const Inner = styled.div `
  display: flex;
  padding: 6.25rem 0;
  width: 90%;
  max-width: 1600px;
  margin: 0 auto;
  flex-direction: column;
  justify-content: center;
  align-items: center;
`;
export const Header = styled.header `
  text-align: center;
  max-width: 48.5rem;
  margin: 0 auto 6.5rem;
  h1 {
    color: var(--white);
    font-size: 4.75rem;
    font-weight: 400;
  }

  .demo-note {
    margin-top: 1rem;
    color: rgba(255, 255, 255, 0.75);
    font-size: 0.9rem;
    line-height: 1.5;
  }

  @media (max-width: 768px) {
    margin-bottom: 2.5rem;
    h1 {
      font-size: 2rem;
    }
  }
`;
export const TestimonialWrapper = styled.div `
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5rem;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }

  @media (min-width: 769px) and (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > :nth-child(n + 3) {
      display: none;
    }
  }
`;
export const Testimonial = styled.div `
  display: flex;
  min-width: 0;
  min-height: 15rem;
  padding: 1.5rem 1.75rem;
  flex-direction: column;
  align-items: flex-start;
  gap: 1.25rem;
  border-left: 2px solid rgba(255, 255, 255, 0.3);

  @media (max-width: 768px) {
    min-height: 12rem;
    padding: 1rem 0;
    border-left: none;
  }
`;
export const Testimony = styled.p `
  color: var(--white);
  font-size: clamp(1.125rem, 1.6vw, 1.5rem);
  font-weight: 400;
  line-height: 2rem;

  @media (max-width: 768px) {
    font-size: 1rem;
    line-height: 1.75rem;
  }
`;
export const UserInfo = styled.div `
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  width: 100%;
`;
export const Name = styled.div `
  display: flex;
  flex-direction: column;
  flex: 4;
  gap: 0.5rem;
  width: 100%;

  h3 {
    color: var(--white);
    font-size: 1.5rem;
    font-weight: 500;
    line-height: 1.5rem;
  }

  p {
    color: var(--light-gray);
    font-size: 0.875rem;
    font-weight: 400;
  }

  @media (max-width: 768px) {
    gap: 0.25rem;

    h3 {
      font-size: 1.25rem;
      line-height: normal;
    }

    p {
      font-size: 0.75rem;
    }
  }
`;
export const Avatar = styled.div `
  margin-left: auto;
  flex: 0 0 3.5rem;
  width: 3.5rem;
  height: 3.5rem;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 50%;
  }

  @media (max-width: 768px) {
    flex-basis: 3rem;
    width: 3rem;
    height: 3rem;
  }
`;
export const PaginationButtonContainer = styled.div `
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-left: auto;
  margin-top: 2.5rem;

  @media (max-width: 768px) {
    gap: 0.75rem;
    margin-top: 1.5rem;
  }
`;
export const Previous = styled.button `
  display: grid;
  place-items: center;
  width: 3.25rem;
  height: 3.25rem;
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 50%;
  background: transparent;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--white);
    outline-offset: 3px;
  }

  img {
    width: 1rem;
    height: 1rem;
    object-fit: contain;
  }
`;
export const Next = styled.button `
  display: grid;
  place-items: center;
  width: 3.25rem;
  height: 3.25rem;
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 50%;
  background: transparent;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--white);
    outline-offset: 3px;
  }

  img {
    width: 1rem;
    height: 1rem;
    object-fit: contain;
  }
`;
