import '@testing-library/jest-dom';
jest.mock('react-markdown', () => { const React = require('react'); return function MockReactMarkdown({ children }) { return React.createElement(React.Fragment, null, children); }; });

