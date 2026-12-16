'use client';
import Link from 'next/link';
import { styled } from 'styled-components';
/* From Uiverse.io by WhiteNervosa - https://uiverse.io/WhiteNervosa/popular-ladybug-27
MIT License, Copyright (c) WhiteNervosa (WhiteNervosa) */
export const Wrapper = styled.section `
  padding: 1rem 0;
  border-bottom: 1px solid var(--navbar-underline);
  position: relative;
  z-index: 20;
  background: #080808;

  .header-link {
    position: relative;
    overflow: visible;

    &::after {
      content: '';
      position: absolute;
      bottom: -2px;
      left: 50%;
      width: 0;
      height: 2px;
      background: #fff;
      transition: left 400ms cubic-bezier(0.25, 0.8, 0.25, 1), width 400ms cubic-bezier(0.25, 0.8, 0.25, 1);
    }

    &:hover::after,
    &:focus::after {
      left: 0;
      width: 100%;
    }

    > span:first-child > span {
      transform: none !important;
    }

    > div {
      display: none;
    }
  }

  @media (max-width: 1024px) {
    padding: 0.75rem 0;
  }
`;
export const Inner = styled.div `
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  width: 90%;
  max-width: 1440px;
  margin: 0 auto;
  gap: clamp(1rem, 2.5vw, 2.5rem);

  @media (max-width: 1024px) {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 1rem;
  }
`;
export const LogoContainer = styled.div `
  flex: 0 0 auto;

  @media (max-width: 1024px) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }
`;
export const BurgerMenu = styled.button `
  display: none;
  position: relative;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 1px solid rgba(201, 161, 107, 0.55);
  border-radius: 0.5rem;
  padding: 0.5rem;
  background: transparent;
  cursor: pointer;

  &::after {
    content: '';
    position: absolute;
    bottom: -2px;
    left: 50%;
    width: 0;
    height: 2px;
    background: #fff;
    transition: left 400ms cubic-bezier(0.25, 0.8, 0.25, 1), width 400ms cubic-bezier(0.25, 0.8, 0.25, 1);
  }

  &:hover::after,
  &:focus::after {
    left: 0;
    width: 100%;
  }

  &:focus-visible {
    outline: 2px solid #c9a16b;
    outline-offset: 3px;
  }

  @media (max-width: 1024px) {
    display: inline-flex;
    img {
      width: 1.5rem;
      height: 1.5rem;
      object-fit: contain;
    }
  }
`;
export const Nav = styled.nav `
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(1rem, 2vw, 2rem);

  a {
    color: var(--white);
    font-size: clamp(0.9rem, 1vw, 1rem);
    font-weight: 400;
  }

  @media (max-width: 1024px) {
    flex-direction: column;
    align-items: stretch;
    gap: 0;

    a {
      display: block;
      width: 100%;
      padding: 0.8rem 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 1rem;

      > div {
        display: none;
      }

      span {
        color: #fff;
        font-size: 1.05rem;
        font-weight: 500;
      }
    }
  }
`;
export const MenuPanel = styled.div `
  display: contents;

  @media (max-width: 1024px) {
    display: none;
    position: relative;
    margin-left: auto;
    width: min(22rem, 90vw);
    flex: 0 1 22rem;
    max-height: calc(100vh - 5rem);
    box-sizing: border-box;
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
    overflow-y: auto;
    padding: 0.75rem 1rem 1rem;
    background: #101010;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 0 0 0.75rem 0.75rem;
    box-shadow: 0 1rem 2rem rgba(0, 0, 0, 0.4);

    &.active {
      display: flex;
    }
  }
`;
export const AbsoluteLinks = styled(Link) `
  position: absolute;
  top: 40px;
  color: var(--link-color);
  font-size: 1rem;
  font-weight: 400;
`;
export const CallToActions = styled.div `
  display: flex;
  align-items: center;
  gap: 1rem;
  flex: 0 0 auto;

  div {
    span {
      color: var(--white);
      font-size: 1rem;
      font-weight: 600;
    }
  }

  @media (max-width: 1024px) {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;

    > a,
    > div {
      display: flex;
      justify-content: center;
      min-height: 2.75rem;
      align-items: center;
    }

    > a:last-child {
      width: 100%;
      box-sizing: border-box;
    }

    > a:first-child {
      padding: 0.5rem 0;

      > div {
        display: none;
      }

      span {
        color: #fff;
        font-size: 1rem;
      }
    }
  }
`;
