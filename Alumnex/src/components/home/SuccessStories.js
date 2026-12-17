'use client';
import PopImage from '@/components/ui/PopImage';
import Image from 'next/image';
import future_banner from '../../../public/images/Big_Alumni_photo.jpg';
import future_mobile_banner from '../../../public/images/Small_alumni_photo.jpg';
import { Wrapper, Inner, Header, CardContainer, Card, TextCtn, SVGCtn, Stats, Stat, Banner, DemoNote } from './SuccessStories.styles';
import MaskText from '@/components/ui/MaskText';
import { useIsMobile } from '@/lib/useIsMobile';
import { cardsInfo, desktopHeaderPhrase, desktopParagraphPhrase, mobileHeaderPhrase, mobileParagraphPhrase, stats, } from './SuccessStories.constants';
const ProfessionalFuture = () => {
    const isMobile = useIsMobile();
    return (<Wrapper>
      <Inner>
        <Header>
          {isMobile ? (<>
              <MaskText phrases={mobileHeaderPhrase} tag="h1"/>
              <MaskText phrases={mobileParagraphPhrase} tag="p"/>
            </>) : (<>
              <MaskText phrases={desktopHeaderPhrase} tag="h1"/>
              <MaskText phrases={desktopParagraphPhrase} tag="p"/>
            </>)}
        </Header>
        <CardContainer>
          {cardsInfo.map((info, i) => (<Card key={i}>
              <SVGCtn>
                <PopImage order={i}><Image src={info.image} alt={info.imageAlt} fill sizes="(max-width: 768px) 90vw, 42vw"/></PopImage>
              </SVGCtn>
              <TextCtn>
                <MaskText phrases={new Array(info.title)} tag="h3"/>
                <MaskText phrases={new Array(info.details)} tag="p"/>
              </TextCtn>
            </Card>))}
        </CardContainer>
        <DemoNote aria-hidden="true"/>
        <Stats>
          {stats.map((stat, i) => (<Stat key={i}>
              <MaskText phrases={new Array(stat.number)} tag="h1"/>
              <MaskText phrases={new Array(stat.subtitle)} tag="p"/>
            </Stat>))}
        </Stats>
      </Inner>
      <Banner>
        <PopImage><picture>
          <source media="(max-width: 768px)" srcSet={future_mobile_banner.src}/>
          <Image src={future_banner} alt="Alumni community gathering" fill sizes="100vw"/>
        </picture></PopImage>
      </Banner>
    </Wrapper>);
};
export default ProfessionalFuture;
