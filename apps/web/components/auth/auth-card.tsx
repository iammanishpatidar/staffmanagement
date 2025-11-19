import React from 'react';
import { Card, CardContent, CardHeader } from '../ui/card';

const AuthCard = ({
  children,
  title,
  description,
}: {
  children: React.ReactNode;
  title?: string;
  description?: string;
}) => {
  return (
    <Card className='p-5 rounded-3xl border-none lg:border lg:border-solid lg:border-[#ff] bg-transparent lg:bg-[#3f3e421f] lg:bg-blend-lighten'>
      {(title || description) && (
        <CardHeader className='flex flex-col items-center gap-3 p-0 typography'>
          {title && <h2 className='border-none p-0 text-white'>{title}</h2>}
          {description && <p className='m-0 text-[#969696]'>{description}</p>}
        </CardHeader>
      )}
      <CardContent className='p-0'>{children}</CardContent>
    </Card>
  );
};

export default AuthCard;
