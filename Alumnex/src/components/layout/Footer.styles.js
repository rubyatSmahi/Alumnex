'use client';
import { styled } from 'styled-components';
export const Wrapper = styled.footer `
  padding-bottom: 3.5rem;
`;
export const Inner = styled.main `
  width: 90%;
  max-width: 1440px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 3.75rem;

  @media (max-width: 768px) {
    gap: 2.5rem;
  }
`;
export const FooterLogo = styled.div `
  display: flex;
  align-items: center;
`;
export const FooterMainContent = styled.div `
  display: flex;
  flex-direction: column;
  padding: 3.75rem 0 3.25rem;
  border-top: 0.0625rem solid #3d3d3d;
  gap: 3.25rem;
`;
export const FooterMiddle = styled.div `
  display: flex;
  justify-content: space-between;
  width: 100%;
  gap: 2rem;

  @media (max-width: 900px) {
    flex-direction: column;
    gap: 2.5rem;
  }
`;
export const FooterCallout = styled.div `
  display: flex;
  padding: 1.25rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(201, 161, 107, 0.35);
`;
export const TextCtn = styled.div `
  display: flex;
  flex-direction: column;
  gap: 1rem;

  p {
    max-width: 19.5625rem;
    font-size: 1.25rem;
    font-weight: 400;
  }

  @media (max-width: 900px) {
    p {
      max-width: 36rem;
      font-size: 1.125rem;
    }
  }
`;
export const FooterNavigation = styled.div `
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;

  @media (max-width: 900px) {
    grid-template-columns: 1fr 1fr;
    gap: 2.5rem 3rem;
  }
`;
export const GridColumn = styled.div `
  display: flex;
  min-width: 12.5rem;
  width: 100%;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;

  @media (max-width: 900px) {
    min-width: auto;
  }
`;
export const LinksContainer = styled.ul `
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;

  li {
    color: #efefef;
    font-size: 1rem;
    font-weight: 400;
    cursor: pointer;
    position: relative;

    &::after {
      position: absolute;
      content: '';
      width: 100%;
      height: 1px;
      background-color: #efefef;
      left: 0;
      bottom: -5px;
      transform: scaleX(0);
      transition: all 0.5s cubic-bezier(0.165, 0.84, 0.44, 1);
      transform-origin: center;
    }

    &:hover {
      &::after {
        width: 100%;
        transform: scaleX(1);
      }
    }
  }
`;
export const FooterBottom = styled.div `
  display: flex;
  align-items: center;
  justify-content: space-between;

  @media (max-width: 900px) {
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }
`;
export const Translator = styled.div `
  display: flex;
  align-items: center;
  gap: 1.12rem;
  cursor: pointer;

  h3 {
    font-size: 1.5rem;
    font-weight: 400;
  }

  @media (max-width: 768px) {
    gap: 0.5rem;

    h3 {
      font-size: 1rem;
    }
  }
`;
export const CopyRight = styled.div `
  font-size: 1rem;
  font-weight: 400;
  display: flex;
  align-items: center;

  @media (max-width: 768px) {
    font-size: 0.875rem;
    gap: 0.25rem;
  }
`;
