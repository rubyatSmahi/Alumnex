'use client';
import { useEffect, useState } from 'react';
import { Wrapper, Inner, Header, TestimonialWrapper, Testimonial, Testimony, UserInfo, Name, Avatar, PaginationButtonContainer, Previous, Next, } from './JoinCommunitySection.styles';
import ic_arrow_left from '../../../public/svgs/ic_arrow_left.svg';
import ic_arrow_right from '../../../public/svgs/ic_arrow_right.svg';
import Image from 'next/image';
import MaskText from '@/components/ui/MaskText';
import { desktopHeaderPhrase, testimonials } from './JoinCommunitySection.constants';
const JoinSection = () => {
    const [testimonialsArr, setTestimonialsArr] = useState(testimonials);
    const [visibleCount, setVisibleCount] = useState(3);
    useEffect(() => {
        const mobile = window.matchMedia('(max-width: 768px)');
        const tablet = window.matchMedia('(max-width: 900px)');
        const updateVisibleCount = () => {
            setVisibleCount(mobile.matches ? 1 : tablet.matches ? 2 : 3);
        };
        updateVisibleCount();
        mobile.addEventListener('change', updateVisibleCount);
        tablet.addEventListener('change', updateVisibleCount);
        return () => {
            mobile.removeEventListener('change', updateVisibleCount);
            tablet.removeEventListener('change', updateVisibleCount);
        };
    }, []);
    const next = () => {
        const newArr = [...testimonialsArr.slice(1), testimonialsArr[0]];
        setTestimonialsArr(newArr);
    };
    const previous = () => {
        const newArr = [
            ...testimonialsArr.slice(-1),
            ...testimonialsArr.slice(0, -1),
        ];
        setTestimonialsArr(newArr);
    };
    const mappedTestimonials = testimonialsArr.slice(0, visibleCount);
    return (<Wrapper id="stories">
      <Inner>
        <Header>
          <MaskText phrases={desktopHeaderPhrase} tag="h1"/>
          <p className="demo-note">Profiles and sample statements are illustrative only, not real alumni testimonials.</p>
        </Header>
        <TestimonialWrapper>
          {mappedTestimonials.map((t) => (<Testimonial key={t.testimony}>
              <Testimony>{t.testimony}</Testimony>
              <UserInfo>
                <Name>
                  <MaskText phrases={new Array(t.person)} tag="h3"/>
                  <MaskText phrases={new Array('Illustrative example')} tag="p"/>
                </Name>
                <Avatar>
                  <Image src={t.avatar} alt="Illustrative profile portrait, not a real testimonial"/>
                </Avatar>
              </UserInfo>
            </Testimonial>))}
        </TestimonialWrapper>
        <PaginationButtonContainer>
          <Previous type="button" aria-label="Previous community example" onClick={previous}>
            <Image src={ic_arrow_left} alt="" aria-hidden="true"/>
          </Previous>
          <Next type="button" aria-label="Next community example" onClick={next}>
            <Image src={ic_arrow_right} alt="" aria-hidden="true"/>
          </Next>
        </PaginationButtonContainer>
      </Inner>
    </Wrapper>);
};
export default JoinSection;
