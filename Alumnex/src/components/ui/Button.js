import { LinkTo } from './Button.styles';
const GetStartedButton = ({ padding, href = '/register', onClick }) => {
    return (<LinkTo style={{
            padding: padding,
        }} href={href} onClick={onClick}>
      Get Started
    </LinkTo>);
};
export default GetStartedButton;
