import React from 'react';
import { Outlet } from 'react-router-dom';
import { Container, Tabs, TabList, TabPanels, Tab } from '@chakra-ui/react';

const Layout = () => {
  return (
    <Container>
      <Tabs isFitted variant="enclosed" colorScheme="green" align="center">
        <TabList>
          <Tab>Quran Chapters</Tab>
        </TabList>
        <TabPanels />
      </Tabs>
      <Outlet />
    </Container>
  );
};

export default Layout;