'use client';
import Image from 'next/image';
import { Wrapper, Inner, LogoContainer, Nav, CallToActions, BurgerMenu, MenuPanel } from './Header.styles';
import ic_bars from '../../../public/svgs/ic_bars.svg';
import GetStartedButton from '@/components/ui/Button';
import AnimatedLink from '@/components/ui/AnimatedLink';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { links } from './Header.constants';
import AlumnexLogo from './AlumnexLogo';
const Header = () => {
    const [isOpen, setIsOpen] = useState(false);
    const pathname = usePathname();
    useEffect(() => {
        setIsOpen(false);
    }, [pathname]);
    useEffect(() => {
        const desktop = window.matchMedia('(min-width: 1025px)');
        const closeOnDesktop = (event) => {
            if (event.matches) setIsOpen(false);
        };
        desktop.addEventListener('change', closeOnDesktop);
        return () => desktop.removeEventListener('change', closeOnDesktop);
    }, []);
    return (<Wrapper>
      <Inner>
        <LogoContainer>
          <AlumnexLogo priority />
          <BurgerMenu type="button" aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={isOpen} aria-controls="primary-navigation" onClick={() => setIsOpen(open => !open)}>
            <Image src={ic_bars} alt="" aria-hidden="true"/>
          </BurgerMenu>
        </LogoContainer>
        <MenuPanel id="primary-navigation" className={isOpen ? 'active' : ''}>
          <Nav>
            {links.map((link, i) => (<AnimatedLink className="header-link" key={i} title={link.linkTo} href={link.url} onNavigate={() => setIsOpen(false)}/>))}
          </Nav>
          <CallToActions>
            <AnimatedLink className="header-link" title="Login" href="/login" onNavigate={() => setIsOpen(false)}/>
            <GetStartedButton padding="0.5rem 0.75rem" onClick={() => setIsOpen(false)}/>
          </CallToActions>
        </MenuPanel>
      </Inner>
    </Wrapper>);
};
export default Header;
